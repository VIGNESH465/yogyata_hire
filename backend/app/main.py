"""FastAPI application entrypoint and factory for the Yogyata backend."""

from __future__ import annotations

import ipaddress
import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.middleware.trustedhost import TrustedHostMiddleware

from app.api.v1.router import api_v1_router
from app.core.config import Settings, get_settings
from app.core.logging_config import configure_logging
from app.core.middleware import InMemoryRateLimitMiddleware, SecurityHeadersMiddleware
from app.database.connection import dispose_engine
from app.services.exceptions import (
    AuthenticationError,
    AuthorizationError,
    ConflictError,
    ExternalServiceError,
    FileValidationError,
    NotFoundError,
    ServiceError,
    ServiceUnavailableError,
    ValidationError,
)

logger = logging.getLogger(__name__)

CORS_ALLOWED_METHODS: list[str] = [
    "GET",
    "HEAD",
    "POST",
    "PUT",
    "PATCH",
    "DELETE",
    "OPTIONS",
]
CORS_ALLOWED_HEADERS: list[str] = [
    "Accept",
    "Accept-Language",
    "Authorization",
    "Content-Type",
    "Origin",
    "X-Request-ID",
    "X-Requested-With",
]
CORS_EXPOSED_HEADERS: list[str] = ["X-Request-ID", "Retry-After"]


def _trusted_host_patterns(allowed_hosts: list[str]) -> list[str]:
    """Convert validated ALLOWED_HOSTS values to Starlette host patterns.

    Starlette compares the host without its port, so optional ports are removed
    from host entries. Bare IPv6 addresses are normalized to bracketed form.
    """
    patterns: list[str] = []
    for host in allowed_hosts:
        value = host.strip().lower()
        if value == "*":
            patterns.append("*")
            continue
        if value.startswith("["):
            end = value.find("]")
            if end != -1:
                patterns.append(value[: end + 1])
                continue
        if value.count(":") == 1:
            value = value.split(":", 1)[0]
        else:
            try:
                if isinstance(ipaddress.ip_address(value), ipaddress.IPv6Address):
                    value = f"[{value}]"
            except ValueError:
                pass
        patterns.append(value)
    return patterns


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    """Manage application startup and shutdown lifecycle hooks."""
    app.state.settings.validate_startup_configuration()
    configure_logging()
    yield
    dispose_engine()


def create_app(settings: Settings | None = None) -> FastAPI:
    """Create and configure the FastAPI application instance."""
    active_settings = settings or get_settings()
    # Fail fast before the application can accept any requests.
    active_settings.validate_startup_configuration()
    docs_enabled = bool(active_settings.api_docs_enabled)

    app = FastAPI(
        title=active_settings.app_name,
        description=active_settings.app_description,
        version=active_settings.app_version,
        debug=active_settings.debug,
        openapi_url="/openapi.json" if docs_enabled else None,
        docs_url="/docs" if docs_enabled else None,
        redoc_url="/redoc" if docs_enabled else None,
        lifespan=lifespan,
    )
    app.state.settings = active_settings

    # Starlette builds middleware in LIFO order: the last middleware added runs first.
    # Register from innermost to outermost to achieve this request order:
    # CORS -> SecurityHeaders -> RateLimit -> TrustedHost -> application.
    configured_hosts = active_settings.allowed_hosts or []
    if not configured_hosts and active_settings.environment != "production":
        # Preserve development/test compatibility when the allowlist is explicitly empty.
        trusted_host_patterns = ["*"]
    else:
        trusted_host_patterns = _trusted_host_patterns(configured_hosts)
    app.add_middleware(
        TrustedHostMiddleware,
        allowed_hosts=trusted_host_patterns,
        www_redirect=False,
    )
    app.add_middleware(InMemoryRateLimitMiddleware, settings=active_settings)
    app.add_middleware(SecurityHeadersMiddleware, settings=active_settings)
    if active_settings.cors_origins:
        app.add_middleware(
            CORSMiddleware,
            allow_origins=active_settings.cors_origins,
            allow_credentials=True,
            allow_methods=list(CORS_ALLOWED_METHODS),
            allow_headers=list(CORS_ALLOWED_HEADERS),
            expose_headers=list(CORS_EXPOSED_HEADERS),
        )

    @app.exception_handler(ServiceError)
    async def service_error_handler(
        _: Request,
        exc: ServiceError,
    ) -> JSONResponse:
        status_map = {
            NotFoundError: status.HTTP_404_NOT_FOUND,
            ConflictError: status.HTTP_409_CONFLICT,
            AuthenticationError: status.HTTP_401_UNAUTHORIZED,
            AuthorizationError: status.HTTP_403_FORBIDDEN,
            ValidationError: status.HTTP_422_UNPROCESSABLE_CONTENT,
            FileValidationError: status.HTTP_400_BAD_REQUEST,
            ServiceUnavailableError: status.HTTP_503_SERVICE_UNAVAILABLE,
            ExternalServiceError: status.HTTP_502_BAD_GATEWAY,
        }
        code = status_map.get(type(exc), status.HTTP_400_BAD_REQUEST)
        headers = {"WWW-Authenticate": "Bearer"} if code == status.HTTP_401_UNAUTHORIZED else None
        return JSONResponse(status_code=code, content={"detail": exc.message}, headers=headers)

    @app.exception_handler(Exception)
    async def unhandled_exception_handler(
        _: Request,
        exc: Exception,
    ) -> JSONResponse:
        # Never expose raw exception messages, stack traces, or secrets to clients.
        logger.error("Unhandled server exception (%s).", type(exc).__name__)
        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content={"detail": "Internal server error."},
        )

    app.include_router(api_v1_router, prefix=active_settings.api_v1_prefix)

    return app


app = create_app()
