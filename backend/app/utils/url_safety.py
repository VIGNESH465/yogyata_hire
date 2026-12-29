"""Safe repository URL validation (never performs HTTP or DNS requests)."""

from __future__ import annotations

import ipaddress
import re
import socket
from urllib.parse import urlsplit

from app.services.exceptions import ValidationError

MAX_REPO_URL_LENGTH = 255
_CONTROL_CHAR_RE = re.compile(r"[\x00-\x1f\x7f]")
_HOSTNAME_LABEL_RE = re.compile(r"^[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?$")
_NUMERIC_OR_HEX_LABEL_RE = re.compile(r"^(?:0[xX][0-9A-Fa-f]+|[0-9]+)$")
_BLOCKED_HOSTNAMES: frozenset[str] = frozenset({"localhost", "ip6-localhost", "ip6-loopback"})
_BLOCKED_SUFFIXES: tuple[str, ...] = (".localhost", ".local", ".internal", ".arpa")
_GITHUB_SEGMENT_RE = re.compile(r"^[A-Za-z0-9._-]+$")


def _is_blocked_ip(ip_obj: ipaddress.IPv4Address | ipaddress.IPv6Address) -> bool:
    return (
        ip_obj.is_private
        or ip_obj.is_loopback
        or ip_obj.is_link_local
        or ip_obj.is_multicast
        or ip_obj.is_reserved
        or ip_obj.is_unspecified
    )


def _is_github_host(host: str) -> bool:
    return host == "github.com" or host == "www.github.com" or host.endswith(".github.com")


def _validate_public_host(raw_host: str) -> str:
    host = raw_host.strip().rstrip(".").lower()
    if not host:
        raise ValidationError("Repository URL must include a valid hostname.")

    if host in _BLOCKED_HOSTNAMES or host.endswith(_BLOCKED_SUFFIXES):
        raise ValidationError("Repository URL must not point to a local or internal host.")

    # Canonical IP literal check (IPv4 or bracketed IPv6).
    stripped_ipv6 = host[1:-1] if host.startswith("[") and host.endswith("]") else host
    try:
        ip_obj = ipaddress.ip_address(stripped_ipv6)
    except ValueError:
        ip_obj = None

    if ip_obj is not None:
        if _is_blocked_ip(ip_obj):
            raise ValidationError(
                "Repository URL must not point to a private, loopback, or link-local IP address."
            )
        return host

    # Reject shorthand, hexadecimal, and octal IPv4 representations (e.g. 127.1, 0177.0.0.1,
    # 0x7f.0.0.1, 0x7f000001, 2130706433) without performing DNS lookups.
    labels = host.split(".")
    if labels and all(_NUMERIC_OR_HEX_LABEL_RE.match(label) for label in labels):
        try:
            packed = socket.inet_aton(host)
            ipv4 = ipaddress.IPv4Address(packed)
        except OSError as exc:
            raise ValidationError("Repository URL contains an invalid IP address host.") from exc
        if _is_blocked_ip(ipv4) or str(ipv4) != host:
            raise ValidationError(
                "Repository URL must not use shorthand, octal, hexadecimal, or non-public IP addresses."
            )
        return host

    # Require a multi-label DNS hostname with valid labels (no bare names, spaces, or underscores).
    if "." not in host:
        raise ValidationError("Repository URL must include a valid public domain name.")
    if any(not label or len(label) > 63 or not _HOSTNAME_LABEL_RE.match(label) for label in labels):
        raise ValidationError("Repository URL contains an invalid hostname.")
    return host


def _validate_github_repo_path(path: str) -> None:
    segments = [seg for seg in path.split("/") if seg]
    if len(segments) < 2:
        raise ValidationError(
            "GitHub repository URL must include a valid owner and repository path (https://github.com/<owner>/<repo>)."
        )
    owner, repo = segments[0], segments[1]
    for seg in (owner, repo):
        if seg in {".", ".."} or not _GITHUB_SEGMENT_RE.match(seg):
            raise ValidationError("GitHub repository URL contains an invalid repository path.")


def validate_repository_url(raw_url: str) -> str:
    """Validate an external HTTP/HTTPS repository URL without fetching it.

    - Universally rejects whitespace, control characters, embedded credentials,
      localhost/internal domains, private/loopback/link-local IPs, and shorthand,
      octal, or hexadecimal IPv4 forms.
    - For GitHub hosts, requires HTTPS and a valid ``/<owner>/<repo>`` path.
    """
    if raw_url is None:
        raise ValidationError("Repository URL is required.")
    cleaned = raw_url.strip()
    if not cleaned:
        raise ValidationError("Repository URL must not be empty.")
    if len(cleaned) > MAX_REPO_URL_LENGTH:
        raise ValidationError(
            f"Repository URL exceeds maximum allowed length of {MAX_REPO_URL_LENGTH} characters."
        )
    if _CONTROL_CHAR_RE.search(cleaned) or any(ch.isspace() for ch in cleaned):
        raise ValidationError("Repository URL must not contain whitespace or control characters.")

    parsed = urlsplit(cleaned)
    scheme = parsed.scheme.lower()
    if scheme not in {"http", "https"}:
        raise ValidationError("Repository URL must use http:// or https://.")
    if not parsed.netloc or not parsed.hostname:
        raise ValidationError("Repository URL must include a valid hostname.")
    if parsed.username is not None or parsed.password is not None:
        raise ValidationError("Repository URL must not include embedded credentials.")

    # Touch port to ensure malformed ports fail cleanly.
    try:
        _ = parsed.port
    except ValueError as exc:
        raise ValidationError("Repository URL contains an invalid port.") from exc

    host = _validate_public_host(parsed.hostname)
    if _is_github_host(host):
        if scheme != "https":
            raise ValidationError("GitHub repository URLs must use https://.")
        _validate_github_repo_path(parsed.path)

    return cleaned
