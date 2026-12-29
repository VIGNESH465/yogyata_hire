"""HTTP middleware for security headers, request correlation IDs, and rate limiting."""

from __future__ import annotations

import ipaddress
import re
import threading
import time
from collections import OrderedDict, deque
from uuid import uuid4

from fastapi import Request, Response, status
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware, RequestResponseEndpoint

from app.core.config import Settings

REQUEST_ID_PATTERN = re.compile(r"^[A-Za-z0-9._-]{1,64}$")
RATE_LIMIT_WINDOW_SECONDS = 60.0
RATE_LIMIT_CLEANUP_INTERVAL_SECONDS = 60.0
RATE_LIMIT_MAX_BUCKETS = 10_000
CONTENT_SECURITY_POLICY = "default-src 'none'; frame-ancestors 'none'; base-uri 'none'"
# Swagger UI and ReDoc are HTML docs rather than API payloads and need their bundled assets.
DOCS_CONTENT_SECURITY_POLICY = (
    "default-src 'self' https://cdn.jsdelivr.net; "
    "script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net; "
    "style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net; "
    "img-src 'self' data: https://fastapi.tiangolo.com; "
    "frame-ancestors 'none'; base-uri 'none'"
)
STRICT_TRANSPORT_SECURITY = "max-age=31536000; includeSubDomains"


def _parse_ip(value: str) -> ipaddress.IPv4Address | ipaddress.IPv6Address | None:
    """Parse a plain, bracketed, or host:port IP value without raising."""
    candidate = value.strip()
    if not candidate:
        return None
    if candidate.startswith("["):
        end = candidate.find("]")
        if end == -1:
            return None
        host = candidate[1:end]
        remainder = candidate[end + 1 :]
        if remainder and not (remainder.startswith(":") and remainder[1:].isdigit()):
            return None
        candidate = host
    elif candidate.count(":") == 1 and "." in candidate:
        host, _, port = candidate.partition(":")
        if port.isdigit():
            candidate = host
    try:
        return ipaddress.ip_address(candidate)
    except ValueError:
        return None


class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    """Attach standard defensive HTTP headers and a validated request ID."""

    def __init__(self, app, settings: Settings | None = None) -> None:  # type: ignore[no-untyped-def]
        super().__init__(app)
        self._environment = settings.environment if settings is not None else "development"
        prefix = settings.api_v1_prefix if settings is not None else "/api/v1"
        self._api_prefix = prefix.rstrip("/") or ""
        self._auth_prefix = f"{self._api_prefix}/auth"

    def _is_auth_path(self, path: str) -> bool:
        return path == self._auth_prefix or path.startswith(f"{self._auth_prefix}/")

    def _is_docs_path(self, path: str) -> bool:
        return path == "/redoc" or path == "/docs" or path.startswith("/docs/")

    async def dispatch(
        self,
        request: Request,
        call_next: RequestResponseEndpoint,
    ) -> Response:
        incoming_request_id = request.headers.get("X-Request-ID")
        if incoming_request_id and REQUEST_ID_PATTERN.fullmatch(incoming_request_id):
            request_id = incoming_request_id
        else:
            request_id = uuid4().hex
        request.state.request_id = request_id

        response = await call_next(request)
        response.headers["X-Request-ID"] = request_id
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "DENY")
        response.headers.setdefault("Referrer-Policy", "no-referrer")
        response.headers.setdefault(
            "Permissions-Policy",
            "geolocation=(), microphone=(), camera=()",
        )
        csp = (
            DOCS_CONTENT_SECURITY_POLICY
            if self._is_docs_path(request.url.path)
            else CONTENT_SECURITY_POLICY
        )
        response.headers.setdefault("Content-Security-Policy", csp)

        if self._environment == "production" and request.url.scheme == "https":
            response.headers.setdefault(
                "Strict-Transport-Security",
                STRICT_TRANSPORT_SECURITY,
            )

        if self._is_auth_path(request.url.path):
            response.headers["Cache-Control"] = "no-store"
            response.headers["Pragma"] = "no-cache"

        return response


class InMemoryRateLimitMiddleware(BaseHTTPMiddleware):
    """Lightweight sliding-window per-IP rate limiter for API protection.

    Uses stricter limits for authentication endpoints. Buckets are pruned
    periodically and bounded by an LRU capacity to prevent unbounded memory use.
    Trusted reverse proxy client addresses are used only when the direct peer is
    explicitly configured in ``TRUSTED_PROXY_IPS``.
    """

    def __init__(  # type: ignore[no-untyped-def]
        self,
        app,
        settings: Settings,
        *,
        max_buckets: int = RATE_LIMIT_MAX_BUCKETS,
        cleanup_interval_seconds: float = RATE_LIMIT_CLEANUP_INTERVAL_SECONDS,
    ) -> None:
        super().__init__(app)
        self._settings = settings
        self.window_seconds = RATE_LIMIT_WINDOW_SECONDS
        self.cleanup_interval_seconds = max(0.0, cleanup_interval_seconds)
        self.max_buckets = max(1, max_buckets)
        self._lock = threading.Lock()
        self._buckets: OrderedDict[tuple[str, str], deque[float]] = OrderedDict()
        self._last_cleanup = 0.0
        self._trusted_proxy_networks = tuple(
            ipaddress.ip_network(entry, strict=False)
            for entry in settings.trusted_proxy_ips
        )
        prefix = settings.api_v1_prefix.rstrip("/") or ""
        self._health_paths = {f"{prefix}/health", f"{prefix}/health/db"}
        self._auth_prefix = f"{prefix}/auth"

    def _is_trusted_proxy(self, address: ipaddress.IPv4Address | ipaddress.IPv6Address) -> bool:
        return any(address in network for network in self._trusted_proxy_networks)

    def _get_client_ip(self, request: Request) -> str:
        raw_peer = request.client.host if request.client and request.client.host else ""
        peer_ip = _parse_ip(raw_peer) if raw_peer else None
        if peer_ip is None:
            return raw_peer or "unknown"
        if not self._trusted_proxy_networks or not self._is_trusted_proxy(peer_ip):
            return raw_peer

        forwarded_for = request.headers.get("X-Forwarded-For")
        if not forwarded_for:
            return str(peer_ip)

        hops = [hop.strip() for hop in forwarded_for.split(",") if hop.strip()]
        if not hops:
            return str(peer_ip)

        for hop in reversed(hops):
            hop_ip = _parse_ip(hop)
            if hop_ip is None:
                # Malformed forwarding data must not be trusted; fall back to peer.
                return str(peer_ip)
            if self._is_trusted_proxy(hop_ip):
                continue
            return str(hop_ip)

        first_ip = _parse_ip(hops[0])
        return str(first_ip) if first_ip is not None else str(peer_ip)

    def _is_auth_request(self, path: str, method: str) -> bool:
        if method not in {"POST", "PUT", "PATCH"}:
            return False
        return path == self._auth_prefix or path.startswith(f"{self._auth_prefix}/")

    def _cleanup_expired_locked(self, cutoff: float) -> None:
        stale_keys = [
            key
            for key, timestamps in self._buckets.items()
            if not timestamps or timestamps[-1] <= cutoff
        ]
        for key in stale_keys:
            del self._buckets[key]

    def _maybe_cleanup_locked(self, now: float, cutoff: float) -> None:
        if now - self._last_cleanup >= self.cleanup_interval_seconds:
            self._cleanup_expired_locked(cutoff)
            self._last_cleanup = now

    async def dispatch(
        self,
        request: Request,
        call_next: RequestResponseEndpoint,
    ) -> Response:
        if not self._settings.rate_limit_enabled:
            return await call_next(request)
        if request.method == "OPTIONS":
            return await call_next(request)

        path = request.url.path
        if path in self._health_paths:
            return await call_next(request)

        is_auth = self._is_auth_request(path, request.method)
        bucket_type = "auth" if is_auth else "api"
        limit = (
            self._settings.rate_limit_auth_per_minute
            if is_auth
            else self._settings.rate_limit_api_per_minute
        )

        key = (self._get_client_ip(request), bucket_type)
        now = time.monotonic()
        cutoff = now - self.window_seconds

        with self._lock:
            self._maybe_cleanup_locked(now, cutoff)
            timestamps = self._buckets.get(key)
            if timestamps is None:
                if len(self._buckets) >= self.max_buckets:
                    self._cleanup_expired_locked(cutoff)
                while len(self._buckets) >= self.max_buckets and self._buckets:
                    # Evict the least recently used bucket as a bounded safeguard.
                    self._buckets.popitem(last=False)
                timestamps = deque()
                self._buckets[key] = timestamps
            else:
                self._buckets.move_to_end(key)
                while timestamps and timestamps[0] <= cutoff:
                    timestamps.popleft()

            if len(timestamps) >= limit:
                retry_after = max(1, int(self.window_seconds - (now - timestamps[0])))
                return JSONResponse(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    content={"detail": "Too many requests. Please try again later."},
                    headers={"Retry-After": str(retry_after)},
                )
            timestamps.append(now)

        return await call_next(request)
