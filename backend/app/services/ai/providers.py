"""Configurable AI provider clients with strict validation, safety checks, and error handling."""

from __future__ import annotations

import ipaddress
import json
import logging
import re
import ssl
import sys
from functools import lru_cache
from typing import Any
from urllib.parse import urlsplit

import httpx

from app.core.config import Settings
from app.services.exceptions import ExternalServiceError, ServiceUnavailableError, ValidationError
from app.utils.url_safety import _validate_public_host

logger = logging.getLogger(__name__)

DEFAULT_OPENAI_MODEL = "gpt-4o-mini"
DEFAULT_GEMINI_MODEL = "gemini-2.0-flash"

_MODEL_NAME_RE = re.compile(r"^[A-Za-z0-9._:/-]+$")
_GEMINI_BLOCK_FINISH_REASONS: frozenset[str] = frozenset(
    {"SAFETY", "RECITATION", "BLOCKLIST", "PROHIBITED_CONTENT", "SPII"}
)


def _validate_model_name(model_name: str, provider: str) -> str:
    cleaned = model_name.strip()
    if (
        not cleaned
        or len(cleaned) > 100
        or ".." in cleaned
        or not _MODEL_NAME_RE.match(cleaned)
    ):
        raise ServiceUnavailableError(
            f"Invalid AI_MODEL configured for AI_PROVIDER='{provider}'."
        )
    return cleaned


_CONTROL_CHAR_RE = re.compile(r"[\x00-\x1f\x7f]")
_BLOCKED_METADATA_HOSTS: frozenset[str] = frozenset({"metadata.goog", "metadata.google.internal"})
_SERVER_AUTH_OID = "1.3.6.1.5.5.7.3.1"


@lru_cache(maxsize=1)
def _build_httpx_verify() -> ssl.SSLContext | bool:
    """Return a TLS verification context trusting OS root CAs on Windows.

    Keeps full certificate chain and hostname verification enabled while
    allowing locally installed system root certificates (e.g., corporate or
    antivirus TLS scanning roots) to validate in Windows environments.
    """
    if sys.platform != "win32" or not hasattr(ssl, "enum_certificates"):
        return True
    ctx = ssl.create_default_context()
    for cert_bytes, encoding, trust in ssl.enum_certificates("ROOT"):
        if encoding != "x509_asn":
            continue
        if trust is not True and (
            not isinstance(trust, set) or _SERVER_AUTH_OID not in trust
        ):
            continue
        try:
            ctx.load_verify_locations(cadata=ssl.DER_cert_to_PEM_cert(cert_bytes))
        except ssl.SSLError:
            continue
    return ctx


def _is_blocked_mapped_ipv4(raw_host: str) -> bool:
    """Detect IPv4-mapped IPv6 literals pointing at private/loopback/link-local addresses."""
    candidate = raw_host.strip().rstrip(".").lower()
    if candidate.startswith("[") and candidate.endswith("]"):
        candidate = candidate[1:-1]
    try:
        ip_obj = ipaddress.ip_address(candidate)
    except ValueError:
        return False
    if isinstance(ip_obj, ipaddress.IPv6Address) and ip_obj.ipv4_mapped is not None:
        mapped = ip_obj.ipv4_mapped
        return (
            mapped.is_private
            or mapped.is_loopback
            or mapped.is_link_local
            or mapped.is_multicast
            or mapped.is_reserved
            or mapped.is_unspecified
        )
    return False


def _validate_base_url(base_url: str, *, settings: Settings, provider: str) -> str:
    cleaned = base_url.strip().rstrip("/")
    if not cleaned:
        raise ServiceUnavailableError(
            f"AI base URL is empty for AI_PROVIDER='{provider}'."
        )
    if _CONTROL_CHAR_RE.search(cleaned) or any(ch.isspace() for ch in cleaned):
        raise ServiceUnavailableError(
            f"AI base URL for '{provider}' must not contain whitespace or control characters."
        )

    parsed = urlsplit(cleaned)
    scheme = parsed.scheme.lower()
    if scheme not in {"http", "https"}:
        raise ServiceUnavailableError(
            f"AI base URL for '{provider}' must start with http:// or https://."
        )
    if not parsed.netloc or not parsed.hostname:
        raise ServiceUnavailableError(
            f"AI base URL for '{provider}' must include a valid hostname."
        )
    if parsed.username is not None or parsed.password is not None:
        raise ServiceUnavailableError(
            f"AI base URL for '{provider}' must not include embedded credentials."
        )
    try:
        _ = parsed.port
    except ValueError as exc:
        raise ServiceUnavailableError(
            f"AI base URL for '{provider}' contains an invalid port."
        ) from exc

    if settings.environment in {"staging", "production"}:
        if scheme != "https":
            raise ServiceUnavailableError(
                f"AI base URL for '{provider}' must use HTTPS in {settings.environment}."
            )
        normalized_host = parsed.hostname.strip().rstrip(".").lower()
        if normalized_host in _BLOCKED_METADATA_HOSTS or _is_blocked_mapped_ipv4(normalized_host):
            raise ServiceUnavailableError(
                f"AI base URL for '{provider}' must not target local, private, or metadata hosts in {settings.environment}."
            )
        try:
            _validate_public_host(parsed.hostname)
        except ValidationError as exc:
            raise ServiceUnavailableError(
                f"AI base URL for '{provider}' must not target local, private, or metadata hosts in {settings.environment}."
            ) from exc

    return cleaned


def _extract_json_object(raw_text: str) -> dict[str, Any]:
    """Parse a JSON object from raw model output, tolerating fenced markdown blocks."""
    cleaned = raw_text.strip()
    if not cleaned:
        raise ExternalServiceError("AI provider returned empty content.")
    if cleaned.startswith("```"):
        cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned, flags=re.IGNORECASE)
        cleaned = re.sub(r"\s*```$", "", cleaned)
    try:
        parsed = json.loads(cleaned)
    except json.JSONDecodeError as exc:
        match = re.search(r"\{.*\}", cleaned, flags=re.DOTALL)
        if not match:
            raise ExternalServiceError("AI provider returned non-JSON content.") from exc
        try:
            parsed = json.loads(match.group(0))
        except json.JSONDecodeError as inner_exc:
            raise ExternalServiceError("AI provider returned malformed JSON.") from inner_exc
    if not isinstance(parsed, dict):
        raise ExternalServiceError("AI provider response must be a JSON object.")
    return parsed


def _handle_http_status_error(exc: httpx.HTTPStatusError, provider: str) -> None:
    """Map provider HTTP failures to safe, actionable errors without leaking secrets or bodies."""
    code = exc.response.status_code
    logger.warning("AI provider '%s' returned HTTP %s.", provider, code)
    if code in (401, 403):
        raise ExternalServiceError(
            f"AI provider '{provider}' authentication failed (HTTP {code}). Verify AI_API_KEY configuration."
        ) from exc
    if code == 429:
        retry_after = exc.response.headers.get("retry-after", "").strip()
        suffix = f" Retry after {retry_after}s." if retry_after.isdigit() else ""
        raise ServiceUnavailableError(
            f"AI provider '{provider}' rate limit exceeded (HTTP 429).{suffix}"
        ) from exc
    if 500 <= code <= 599:
        raise ServiceUnavailableError(
            f"AI provider '{provider}' is temporarily unavailable (HTTP {code})."
        ) from exc
    raise ExternalServiceError(
        f"AI provider '{provider}' rejected the request (HTTP {code})."
    ) from exc


def ensure_ai_provider_configured(settings: Settings) -> tuple[str, str]:
    """Validate AI provider settings and return ``(provider, model_name)``."""
    provider = settings.ai_provider
    if provider == "disabled":
        raise ServiceUnavailableError(
            "AI service is not configured. Set AI_PROVIDER ('openai', 'gemini', or 'rule_based') "
            "and AI_API_KEY (for external LLM providers) in environment variables."
        )
    if provider == "rule_based":
        return "rule_based", "deterministic-matcher-v1"

    api_key = settings.ai_api_key.get_secret_value().strip()
    if not api_key:
        raise ServiceUnavailableError(
            f"AI_API_KEY is missing for AI_PROVIDER='{provider}'. "
            "Configure AI_API_KEY in environment variables."
        )
    if provider == "openai":
        model = _validate_model_name(settings.ai_model or DEFAULT_OPENAI_MODEL, provider)
        _validate_base_url(settings.ai_base_url, settings=settings, provider=provider)
        return "openai", model
    if provider == "gemini":
        model = _validate_model_name(settings.ai_model or DEFAULT_GEMINI_MODEL, provider)
        _validate_base_url(settings.gemini_base_url, settings=settings, provider=provider)
        return "gemini", model

    raise ServiceUnavailableError(f"Unsupported AI provider: {provider}.")


def call_llm_json(
    settings: Settings,
    *,
    system_prompt: str,
    user_prompt: str,
) -> tuple[str, str, dict[str, Any]]:
    """Invoke the configured external LLM provider and return validated JSON dict.

    Raises ``ServiceUnavailableError`` when unconfigured, rate-limited, timed out,
    or experiencing provider 5xx/connection errors. Raises ``ExternalServiceError``
    on authentication errors, blocked/truncated outputs, or invalid JSON payloads.
    """
    provider, model_name = ensure_ai_provider_configured(settings)
    if provider == "rule_based":
        raise ServiceUnavailableError("LLM invocation requested while AI_PROVIDER='rule_based'.")

    api_key = settings.ai_api_key.get_secret_value().strip()
    timeout = httpx.Timeout(settings.ai_timeout_seconds)
    max_tokens = settings.ai_max_output_tokens

    try:
        if provider == "openai":
            base = _validate_base_url(settings.ai_base_url, settings=settings, provider=provider)
            url = f"{base}/chat/completions"
            headers = {
                "Authorization": f"Bearer {api_key}",
                "Content-Type": "application/json",
            }
            body = {
                "model": model_name,
                "temperature": 0.1,
                "max_tokens": max_tokens,
                "response_format": {"type": "json_object"},
                "messages": [
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_prompt},
                ],
            }
            with httpx.Client(timeout=timeout, verify=_build_httpx_verify()) as client:
                response = client.post(url, headers=headers, json=body)
            response.raise_for_status()
            data = response.json()
            choice = data["choices"][0]
            finish_reason = choice.get("finish_reason")
            if finish_reason == "length":
                raise ExternalServiceError(
                    "AI provider response was truncated (finish_reason='length')."
                )
            if finish_reason == "content_filter":
                raise ExternalServiceError(
                    "AI provider blocked the response due to content filtering."
                )
            content = choice["message"]["content"]
            if not isinstance(content, str):
                raise ExternalServiceError("AI provider returned non-text message content.")
            return provider, model_name, _extract_json_object(content)

        # Gemini Generative Language REST API
        base = _validate_base_url(settings.gemini_base_url, settings=settings, provider=provider)
        url = f"{base}/models/{model_name}:generateContent"
        headers = {
            "x-goog-api-key": api_key,
            "Content-Type": "application/json",
        }
        body = {
            "system_instruction": {"parts": [{"text": system_prompt}]},
            "contents": [{"role": "user", "parts": [{"text": user_prompt}]}],
            "generationConfig": {
                "temperature": 0.1,
                "maxOutputTokens": max_tokens,
                "responseMimeType": "application/json",
            },
        }
        with httpx.Client(timeout=timeout, verify=_build_httpx_verify()) as client:
            response = client.post(url, headers=headers, json=body)
        response.raise_for_status()
        data = response.json()
        prompt_feedback = data.get("promptFeedback")
        if isinstance(prompt_feedback, dict) and prompt_feedback.get("blockReason"):
            raise ExternalServiceError(
                "AI provider blocked the prompt due to safety policy."
            )
        candidates = data.get("candidates")
        if not isinstance(candidates, list) or not candidates:
            raise ExternalServiceError("AI provider returned no candidates.")
        candidate = candidates[0]
        finish_reason = candidate.get("finishReason")
        if finish_reason == "MAX_TOKENS":
            raise ExternalServiceError(
                "AI provider response was truncated (finishReason='MAX_TOKENS')."
            )
        if finish_reason in _GEMINI_BLOCK_FINISH_REASONS:
            raise ExternalServiceError(
                "AI provider blocked the response due to safety policy."
            )
        content = candidate["content"]["parts"][0]["text"]
        if not isinstance(content, str):
            raise ExternalServiceError("AI provider returned non-text candidate content.")
        return provider, model_name, _extract_json_object(content)

    except httpx.TimeoutException as exc:
        logger.warning("AI provider '%s' request timed out.", provider)
        raise ServiceUnavailableError(
            f"AI provider '{provider}' timed out after {settings.ai_timeout_seconds}s."
        ) from exc
    except httpx.HTTPStatusError as exc:
        _handle_http_status_error(exc, provider)
        raise  # pragma: no cover (unreachable)
    except httpx.RequestError as exc:
        logger.warning("AI provider '%s' connection error (%s).", provider, type(exc).__name__)
        raise ServiceUnavailableError(f"Could not reach AI provider '{provider}'.") from exc
    except ExternalServiceError:
        raise
    except (KeyError, IndexError, TypeError, ValueError) as exc:
        raise ExternalServiceError(
            f"AI provider '{provider}' returned an unexpected response structure."
        ) from exc
