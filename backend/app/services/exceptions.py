"""Domain exceptions raised by the service layer and mapped to HTTP status codes."""

from __future__ import annotations


class ServiceError(Exception):
    """Base class for expected domain errors."""

    def __init__(self, message: str) -> None:
        super().__init__(message)
        self.message = message


class ConflictError(ServiceError):
    """Raised when an operation conflicts with existing persisted state."""


class AuthenticationError(ServiceError):
    """Raised when credentials or authentication tokens are invalid."""


class AuthorizationError(ServiceError):
    """Raised when an account lacks permission or is ineligible for an action."""


class NotFoundError(ServiceError):
    """Raised when a requested entity does not exist."""


class ValidationError(ServiceError):
    """Raised when business-rule validation fails."""


class FileValidationError(ServiceError):
    """Raised when an uploaded file or archive violates security or format rules."""


class ServiceUnavailableError(ServiceError):
    """Raised when an external dependency (e.g., AI provider) is unavailable or unconfigured."""


class ExternalServiceError(ServiceError):
    """Raised when an external provider returns an invalid response or fails."""
