"""Tests for application and database health endpoints and CORS setup."""

from __future__ import annotations

from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.services.health_service import check_database_readiness


def test_health_endpoint_returns_expected_payload(client: TestClient) -> None:
    response = client.get("/api/v1/health")

    assert response.status_code == 200
    assert response.json() == {
        "status": "healthy",
        "application": "Yogyata Backend",
    }


def test_health_endpoint_allows_frontend_cors_origin(client: TestClient) -> None:
    response = client.options(
        "/api/v1/health",
        headers={
            "Origin": "http://localhost:5173",
            "Access-Control-Request-Method": "GET",
        },
    )

    assert response.status_code == 200
    assert response.headers.get("access-control-allow-origin") == "http://localhost:5173"


def test_database_health_endpoint_connected(client: TestClient) -> None:
    response = client.get("/api/v1/health/db")

    assert response.status_code == 200
    assert response.json() == {
        "status": "healthy",
        "application": "Yogyata Backend",
        "database": "connected",
    }


def test_database_health_endpoint_unavailable_sanitized(
    app: FastAPI,
    client: TestClient,
) -> None:
    app.dependency_overrides[check_database_readiness] = lambda: False

    response = client.get("/api/v1/health/db")

    assert response.status_code == 503
    assert response.json() == {
        "status": "unhealthy",
        "application": "Yogyata Backend",
        "database": "unavailable",
    }


def test_openapi_docs_are_available(client: TestClient) -> None:
    response = client.get("/openapi.json")

    assert response.status_code == 200
    schema = response.json()
    assert schema["info"]["title"] == "Yogyata Backend"
    assert "/api/v1/health" in schema["paths"]
    assert "/api/v1/health/db" in schema["paths"]
