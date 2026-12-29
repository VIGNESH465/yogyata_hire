"""Focused tests for Phase 13 Step 2 middleware and rate limiter hardening."""

from __future__ import annotations

import re
import time
from collections import deque
from collections.abc import Generator
from typing import Any

import pytest
from fastapi import FastAPI, Request
from fastapi.testclient import TestClient
from pydantic import ValidationError
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import Settings, get_settings
from app.core.middleware import (
    CONTENT_SECURITY_POLICY,
    STRICT_TRANSPORT_SECURITY,
    InMemoryRateLimitMiddleware,
    SecurityHeadersMiddleware,
)
from app.database.connection import get_db
from app.main import create_app

STRONG_SECRET = "v9F3mQ7xR2pL8sT4wY6zB1nC5hJ0dG7aE3uK9oI2P4rT6"


def _make_catchall_app() -> FastAPI:
    app = FastAPI()

    @app.api_route(
        "/{path:path}",
        methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    )
    async def catch_all(path: str) -> dict[str, str]:
        return {"path": path}

    return app


def _rate_settings(**overrides: Any) -> Settings:
    kwargs: dict[str, Any] = {
        "_env_file": None,
        "environment": "test",
        "jwt_secret_key": "x" * 48,
        "rate_limit_enabled": True,
        "rate_limit_api_per_minute": 100,
        "rate_limit_auth_per_minute": 100,
    }
    kwargs.update(overrides)
    return Settings(**kwargs)


def _production_settings(**overrides: Any) -> Settings:
    kwargs: dict[str, Any] = {
        "_env_file": None,
        "environment": "production",
        "jwt_secret_key": STRONG_SECRET,
        "cors_origins": ["https://app.example.com"],
        "allowed_hosts": ["app.example.com"],
    }
    kwargs.update(overrides)
    return Settings(**kwargs)


def _runtime_middleware_names(app: FastAPI) -> list[str]:
    names: list[str] = []
    current: Any = app.build_middleware_stack()
    while current is not None:
        names.append(type(current).__name__)
        current = getattr(current, "app", None)
    return names


def test_actual_runtime_middleware_order(app: FastAPI) -> None:
    names = _runtime_middleware_names(app)
    assert names.index("CORSMiddleware") < names.index("SecurityHeadersMiddleware")
    assert names.index("SecurityHeadersMiddleware") < names.index("InMemoryRateLimitMiddleware")
    assert names.index("InMemoryRateLimitMiddleware") < names.index("TrustedHostMiddleware")


def test_rate_limited_response_includes_cors_and_security_headers(
    test_settings: Settings,
    test_session_factory: sessionmaker[Session],
) -> None:
    limited_settings = test_settings.model_copy(
        update={
            "rate_limit_enabled": True,
            "rate_limit_auth_per_minute": 1,
        }
    )
    limited_app = create_app(settings=limited_settings)

    def override_get_db() -> Generator[Session, None, None]:
        db = test_session_factory()
        try:
            yield db
        finally:
            db.close()

    limited_app.dependency_overrides[get_settings] = lambda: limited_settings
    limited_app.dependency_overrides[get_db] = override_get_db

    with TestClient(limited_app) as client:
        origin = {"Origin": "http://localhost:5173"}
        first = client.post(
            "/api/v1/auth/logout",
            json={"refresh_token": "bad1"},
            headers=origin,
        )
        assert first.status_code == 401

        second = client.post(
            "/api/v1/auth/logout",
            json={"refresh_token": "bad2"},
            headers=origin,
        )
        assert second.status_code == 429
        assert second.headers.get("access-control-allow-origin") == "http://localhost:5173"
        assert second.headers.get("access-control-allow-credentials") == "true"
        assert second.headers.get("x-content-type-options") == "nosniff"
        assert second.headers.get("x-frame-options") == "DENY"
        assert second.headers.get("referrer-policy") == "no-referrer"
        assert second.headers.get("content-security-policy") == CONTENT_SECURITY_POLICY
        assert second.headers.get("x-request-id")
        assert second.headers.get("retry-after")
        exposed = second.headers.get("access-control-expose-headers", "")
        assert "X-Request-ID" in exposed
        assert "Retry-After" in exposed
        assert second.headers.get("cache-control") == "no-store"
        assert second.headers.get("pragma") == "no-cache"


def test_options_preflight_bypasses_rate_limit() -> None:
    settings = _rate_settings(rate_limit_api_per_minute=1)
    middleware = InMemoryRateLimitMiddleware(_make_catchall_app(), settings=settings)
    with TestClient(middleware) as client:
        for _ in range(3):
            assert client.options("/api/v1/resource").status_code == 200
        assert client.get("/api/v1/resource").status_code == 200
        assert client.get("/api/v1/resource").status_code == 429


def test_expired_inactive_buckets_are_evicted_periodically() -> None:
    settings = _rate_settings()
    middleware = InMemoryRateLimitMiddleware(
        _make_catchall_app(),
        settings=settings,
        cleanup_interval_seconds=60.0,
    )
    now = time.monotonic()
    middleware._buckets[("198.51.100.9", "api")] = deque([now - 120.0])
    middleware._buckets[("198.51.100.8", "auth")] = deque([now - 120.0])
    middleware._buckets[("198.51.100.7", "api")] = deque([now - 10.0])
    middleware._last_cleanup = now - 100.0

    with TestClient(middleware, client=("203.0.113.10", 1234)) as client:
        assert client.get("/api/v1/resource").status_code == 200

    assert ("198.51.100.9", "api") not in middleware._buckets
    assert ("198.51.100.8", "auth") not in middleware._buckets
    assert ("198.51.100.7", "api") in middleware._buckets
    assert ("203.0.113.10", "api") in middleware._buckets


def test_max_bucket_capacity_evicts_least_recently_used() -> None:
    settings = _rate_settings(rate_limit_api_per_minute=100)
    middleware = InMemoryRateLimitMiddleware(
        _make_catchall_app(),
        settings=settings,
        max_buckets=2,
    )
    for address in ("198.51.100.1", "198.51.100.2", "198.51.100.1", "198.51.100.3"):
        with TestClient(middleware, client=(address, 1234)) as client:
            assert client.get("/api/v1/resource").status_code == 200

    assert len(middleware._buckets) == 2
    assert ("198.51.100.2", "api") not in middleware._buckets
    assert ("198.51.100.1", "api") in middleware._buckets
    assert ("198.51.100.3", "api") in middleware._buckets


def test_exact_health_route_matching() -> None:
    settings = _rate_settings(rate_limit_api_per_minute=2)
    middleware = InMemoryRateLimitMiddleware(_make_catchall_app(), settings=settings)
    with TestClient(middleware, client=("203.0.113.5", 1234)) as client:
        for path in ("/api/v1/health", "/api/v1/health/db"):
            for _ in range(3):
                assert client.get(path).status_code == 200
        assert client.get("/api/v1/foo/health").status_code == 200
        assert client.get("/api/v1/foo/health").status_code == 200
        assert client.get("/api/v1/foo/health").status_code == 429


def test_exact_auth_route_prefix_matching() -> None:
    settings = _rate_settings(rate_limit_auth_per_minute=1, rate_limit_api_per_minute=5)
    middleware = InMemoryRateLimitMiddleware(_make_catchall_app(), settings=settings)
    with TestClient(middleware, client=("203.0.113.6", 1234)) as client:
        assert client.post("/api/v1/foo/auth/login").status_code == 200
        assert client.post("/api/v1/foo/auth/login").status_code == 200
        assert client.post("/api/v1/auth/login").status_code == 200
        assert client.post("/api/v1/auth/login").status_code == 429

    assert ("203.0.113.6", "api") in middleware._buckets
    assert ("203.0.113.6", "auth") in middleware._buckets


def test_untrusted_forwarded_for_is_ignored() -> None:
    settings = _rate_settings(
        rate_limit_api_per_minute=1,
        trusted_proxy_ips=["10.0.0.1"],
    )
    middleware = InMemoryRateLimitMiddleware(_make_catchall_app(), settings=settings)
    with TestClient(middleware, client=("203.0.113.50", 1234)) as client:
        first = client.get(
            "/api/v1/resource",
            headers={"X-Forwarded-For": "198.51.100.1"},
        )
        second = client.get(
            "/api/v1/resource",
            headers={"X-Forwarded-For": "198.51.100.2"},
        )
        assert first.status_code == 200
        assert second.status_code == 429

    assert ("203.0.113.50", "api") in middleware._buckets
    assert ("198.51.100.1", "api") not in middleware._buckets
    assert ("198.51.100.2", "api") not in middleware._buckets


def test_configured_trusted_proxy_list_does_not_trust_other_proxies() -> None:
    settings = _rate_settings(
        rate_limit_api_per_minute=1,
        trusted_proxy_ips=["10.0.0.1"],
    )
    middleware = InMemoryRateLimitMiddleware(_make_catchall_app(), settings=settings)
    with TestClient(middleware, client=("10.0.0.2", 1234)) as client:
        first = client.get(
            "/api/v1/resource",
            headers={"X-Forwarded-For": "198.51.100.1"},
        )
        second = client.get(
            "/api/v1/resource",
            headers={"X-Forwarded-For": "198.51.100.2"},
        )
        assert first.status_code == 200
        assert second.status_code == 429

    assert ("10.0.0.2", "api") in middleware._buckets


def test_trusted_proxy_forwarded_for_selects_client_ip() -> None:
    settings = _rate_settings(
        rate_limit_api_per_minute=1,
        trusted_proxy_ips=["10.0.0.0/8"],
    )
    middleware = InMemoryRateLimitMiddleware(_make_catchall_app(), settings=settings)
    with TestClient(middleware, client=("10.0.0.5", 1234)) as client:
        assert (
            client.get(
                "/api/v1/resource",
                headers={"X-Forwarded-For": "198.51.100.1"},
            ).status_code
            == 200
        )
        assert (
            client.get(
                "/api/v1/resource",
                headers={"X-Forwarded-For": "198.51.100.1"},
            ).status_code
            == 429
        )
        assert (
            client.get(
                "/api/v1/resource",
                headers={"X-Forwarded-For": "198.51.100.2"},
            ).status_code
            == 200
        )
        assert (
            client.get(
                "/api/v1/resource",
                headers={"X-Forwarded-For": "198.51.100.3, 10.0.0.9"},
            ).status_code
            == 200
        )

    assert ("198.51.100.1", "api") in middleware._buckets
    assert ("198.51.100.2", "api") in middleware._buckets
    assert ("198.51.100.3", "api") in middleware._buckets


@pytest.mark.parametrize(
    "proxies",
    [["*"], ["not-an-ip"], ["10.0.0.0/33"], ["10.0.0.1", "*"]],
)
def test_trusted_proxy_ips_rejects_wildcards_and_invalid_values(proxies: list[str]) -> None:
    with pytest.raises(ValidationError, match="TRUSTED_PROXY_IPS"):
        Settings(_env_file=None, trusted_proxy_ips=proxies)


def test_request_id_validation_and_state() -> None:
    probe = FastAPI()

    @probe.get("/probe")
    async def probe_request_id(request: Request) -> dict[str, str]:
        return {"request_id": request.state.request_id}

    middleware = SecurityHeadersMiddleware(probe, settings=_rate_settings())
    with TestClient(middleware) as client:
        valid = "client-req_123.abc-XYZ"
        accepted = client.get("/probe", headers={"X-Request-ID": valid})
        assert accepted.headers["x-request-id"] == valid
        assert accepted.json()["request_id"] == valid

        for invalid in ("bad id!", "a/b", "x" * 65):
            replaced = client.get("/probe", headers={"X-Request-ID": invalid})
            header_value = replaced.headers["x-request-id"]
            assert header_value != invalid
            assert re.fullmatch(r"[0-9a-f]{32}", header_value)
            assert replaced.json()["request_id"] == header_value

        missing = client.get("/probe")
        assert re.fullmatch(r"[0-9a-f]{32}", missing.headers["x-request-id"])
        assert missing.json()["request_id"] == missing.headers["x-request-id"]


def test_trusted_host_middleware_accepts_and_rejects_hosts(client: TestClient) -> None:
    assert client.get("/api/v1/health", headers={"Host": "testserver"}).status_code == 200
    assert client.get("/api/v1/health", headers={"Host": "localhost"}).status_code == 200
    rejected = client.get("/api/v1/health", headers={"Host": "evil.example.com"})
    assert rejected.status_code == 400
    assert rejected.text == "Invalid host header"
    assert rejected.headers.get("x-content-type-options") == "nosniff"
    assert rejected.headers.get("content-security-policy") == CONTENT_SECURITY_POLICY


def test_production_trusted_host_accepts_configured_host_only() -> None:
    settings = _production_settings(allowed_hosts=["app.example.com"])
    app = create_app(settings=settings)
    with TestClient(app, base_url="https://app.example.com") as client:
        assert client.get("/api/v1/health").status_code == 200
        assert (
            client.get(
                "/api/v1/health",
                headers={"Host": "app.example.com:8443"},
            ).status_code
            == 200
        )
        assert (
            client.get("/api/v1/health", headers={"Host": "evil.example.com"}).status_code
            == 400
        )


def test_hsts_only_on_production_https_requests() -> None:
    https_app = create_app(settings=_production_settings())
    with TestClient(https_app, base_url="https://app.example.com") as client:
        response = client.get("/api/v1/health")
        assert response.status_code == 200
        assert response.headers.get("strict-transport-security") == STRICT_TRANSPORT_SECURITY

    http_app = create_app(settings=_production_settings())
    with TestClient(http_app, base_url="http://app.example.com") as client:
        response = client.get("/api/v1/health")
        assert response.status_code == 200
        assert "strict-transport-security" not in response.headers


def test_hsts_not_added_in_development_http(client: TestClient) -> None:
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    assert "strict-transport-security" not in response.headers


def test_content_security_policy_header_on_api_responses(client: TestClient) -> None:
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    assert response.headers.get("content-security-policy") == CONTENT_SECURITY_POLICY
    assert "default-src 'none'" in CONTENT_SECURITY_POLICY
    assert "frame-ancestors 'none'" in CONTENT_SECURITY_POLICY


def test_docs_csp_allows_swagger_assets(client: TestClient) -> None:
    response = client.get("/docs")
    assert response.status_code == 200
    csp = response.headers.get("content-security-policy", "")
    assert "cdn.jsdelivr.net" in csp
    assert "frame-ancestors 'none'" in csp


def test_existing_security_headers_preserved(client: TestClient) -> None:
    response = client.get("/api/v1/health")
    assert response.headers.get("x-content-type-options") == "nosniff"
    assert response.headers.get("x-frame-options") == "DENY"
    assert response.headers.get("referrer-policy") == "no-referrer"
    assert response.headers.get("permissions-policy") == "geolocation=(), microphone=(), camera=()"


def test_authentication_responses_disable_caching(client: TestClient) -> None:
    response = client.post(
        "/api/v1/auth/logout",
        json={"refresh_token": "invalid-token"},
    )
    assert response.status_code == 401
    assert response.headers.get("cache-control") == "no-store"
    assert response.headers.get("pragma") == "no-cache"

    health = client.get("/api/v1/health")
    assert health.status_code == 200
    assert "no-store" not in health.headers.get("cache-control", "")
