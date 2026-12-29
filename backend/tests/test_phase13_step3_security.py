"""Focused tests for Phase 13 Step 3: upload, parser, AI transport, and auth security."""

from __future__ import annotations

import io
import logging
import zipfile
from pathlib import Path
from typing import Any

import pytest
from defusedxml import ElementTree as DefusedET
from fastapi.testclient import TestClient
from pydantic import SecretStr, ValidationError
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import Settings
from app.models.enums import ExtractionStatus
from app.schemas.auth import LogoutRequest, RefreshTokenRequest
from app.services import auth_service, storage_service
from app.services.ai.providers import _validate_base_url, ensure_ai_provider_configured
from app.services.exceptions import ServiceUnavailableError
from app.services.resume_parser import extract_resume_text
from tests.helpers import register_and_login_candidate, register_and_login_recruiter

STRONG_SECRET = "v9F3mQ7xR2pL8sT4wY6zB1nC5hJ0dG7aE3uK9oI2P4rT6"


def _build_docx(xml_bytes: bytes) -> bytes:
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, mode="w", compression=zipfile.ZIP_DEFLATED) as zf:
        zf.writestr("word/document.xml", xml_bytes)
    return buf.getvalue()


def _make_settings(environment: str, **overrides: Any) -> Settings:
    kwargs: dict[str, Any] = {
        "_env_file": None,
        "environment": environment,
        "jwt_secret_key": STRONG_SECRET,
    }
    if environment == "production":
        kwargs["cors_origins"] = ["https://app.example.com"]
        kwargs["allowed_hosts"] = ["app.example.com"]
    kwargs.update(overrides)
    return Settings(**kwargs)


# --- Task 1: DOCX parser security (defusedxml) ---
def test_docx_normal_extraction_succeeds_and_uses_defusedxml(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    calls = 0
    real_fromstring = DefusedET.fromstring

    def _spy(text: bytes, *args: Any, **kwargs: Any) -> Any:
        nonlocal calls
        calls += 1
        assert kwargs.get("forbid_dtd") is True
        assert kwargs.get("forbid_entities") is True
        assert kwargs.get("forbid_external") is True
        return real_fromstring(text, *args, **kwargs)

    monkeypatch.setattr(DefusedET, "fromstring", _spy)

    xml = (
        '<?xml version="1.0" encoding="UTF-8"?>'
        '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">'
        "<w:body><w:p><w:r><w:t>Python FastAPI Developer</w:t></w:r></w:p></w:body>"
        "</w:document>"
    ).encode("utf-8")

    text, status = extract_resume_text("resume.docx", _build_docx(xml))
    assert status == ExtractionStatus.COMPLETED
    assert text == "Python FastAPI Developer"
    assert calls == 1


@pytest.mark.parametrize(
    ("encoding", "xml_decl_encoding"),
    [
        ("utf-8", "UTF-8"),
        ("utf-16-le", "UTF-16"),
        ("utf-16-be", "UTF-16"),
        ("utf-32-le", "UTF-32"),
        ("utf-32-be", "UTF-32"),
    ],
)
def test_docx_rejects_dtd_and_entity_across_encodings(
    encoding: str,
    xml_decl_encoding: str,
) -> None:
    bom_map = {
        "utf-8": b"",
        "utf-16-le": b"\xff\xfe",
        "utf-16-be": b"\xfe\xff",
        "utf-32-le": b"\xff\xfe\x00\x00",
        "utf-32-be": b"\x00\x00\xfe\xff",
    }
    malicious_xml = (
        f'<?xml version="1.0" encoding="{xml_decl_encoding}"?>'
        '<!DOCTYPE foo [<!ENTITY xxe "secret">]>'
        '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">'
        "<w:body><w:p><w:r><w:t>&xxe;</w:t></w:r></w:p></w:body>"
        "</w:document>"
    )
    payload = bom_map[encoding] + malicious_xml.encode(encoding)
    text, status = extract_resume_text("evil.docx", _build_docx(payload))
    assert text is None
    assert status == ExtractionStatus.FAILED


@pytest.mark.parametrize("encoding", ["utf-8", "utf-16"])
def test_docx_rejects_billion_laughs_and_external_entity(encoding: str) -> None:
    billion_laughs = (
        '<?xml version="1.0"?>'
        '<!DOCTYPE lolz ['
        '<!ENTITY lol "lol">'
        '<!ENTITY lol2 "&lol;&lol;&lol;&lol;&lol;">'
        '<!ENTITY lol3 "&lol2;&lol2;&lol2;&lol2;&lol2;">'
        "]>"
        '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">'
        "<w:body><w:p><w:r><w:t>&lol3;</w:t></w:r></w:p></w:body>"
        "</w:document>"
    ).encode(encoding)
    text, status = extract_resume_text("bomb.docx", _build_docx(billion_laughs))
    assert text is None
    assert status == ExtractionStatus.FAILED

    external_entity = (
        '<?xml version="1.0"?>'
        '<!DOCTYPE foo [<!ENTITY ext SYSTEM "file:///etc/passwd">]>'
        '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">'
        "<w:body><w:p><w:r><w:t>&ext;</w:t></w:r></w:p></w:body>"
        "</w:document>"
    ).encode(encoding)
    text, status = extract_resume_text("xxe.docx", _build_docx(external_entity))
    assert text is None
    assert status == ExtractionStatus.FAILED


def test_docx_handles_malformed_xml_gracefully() -> None:
    text, status = extract_resume_text("broken.docx", _build_docx(b"<w:document><unclosed"))
    assert text is None
    assert status == ExtractionStatus.FAILED


# --- Task 2: Resume download security ---
def test_resume_download_headers_sanitization_and_authorization(
    client: TestClient,
    test_session_factory: sessionmaker[Session],
) -> None:
    _, owner_hdr = register_and_login_candidate(client, email="resume.owner@example.com")
    _, other_hdr = register_and_login_candidate(client, email="resume.other@example.com")
    _, rec_hdr = register_and_login_recruiter(
        client,
        test_session_factory,
        email="resume.rec@example.com",
        admin_email="resume.admin@example.com",
    )

    upload = client.post(
        "/api/v1/profiles/candidate/me/resumes",
        files={
            "file": (
                '../../evil"name;drop.txt',
                b"Experienced backend engineer in Python and PostgreSQL.",
                "text/plain",
            )
        },
        headers=owner_hdr,
    )
    assert upload.status_code == 201, upload.text
    resume_id = upload.json()["id"]

    dl = client.get(f"/api/v1/profiles/resumes/{resume_id}/download", headers=owner_hdr)
    assert dl.status_code == 200
    assert dl.headers["cache-control"] == "no-store"
    assert dl.headers["pragma"] == "no-cache"
    assert dl.headers["x-content-type-options"] == "nosniff"
    disposition = dl.headers["content-disposition"]
    assert disposition.startswith('attachment; filename="')
    assert ".." not in disposition
    assert "/" not in disposition
    assert "\\" not in disposition
    assert ";" not in disposition.split('filename="', 1)[1]
    assert dl.content == b"Experienced backend engineer in Python and PostgreSQL."

    # Authorization boundaries remain enforced.
    assert client.get(f"/api/v1/profiles/resumes/{resume_id}/download", headers=other_hdr).status_code == 403
    assert client.get(f"/api/v1/profiles/resumes/{resume_id}/download", headers=rec_hdr).status_code == 403


# --- Task 3: File deletion logging ---
def test_delete_stored_file_logs_safe_warning_on_oserror(
    test_settings: Settings,
    monkeypatch: pytest.MonkeyPatch,
    caplog: pytest.LogCaptureFixture,
) -> None:
    secret_payload = b"CONFIDENTIAL_RESUME_CONTENT_12345"
    stored = storage_service.save_bytes(
        test_settings,
        category="resumes",
        owner_id="user-123",
        original_filename="private.txt",
        content_type="text/plain",
        data=secret_payload,
    )

    real_unlink = Path.unlink

    def _fail_unlink(self: Path, missing_ok: bool = False) -> None:
        if self.name == stored.stored_filename:
            raise PermissionError("simulated access denied")
        real_unlink(self, missing_ok=missing_ok)

    monkeypatch.setattr(Path, "unlink", _fail_unlink)

    with caplog.at_level(logging.WARNING, logger="app.services.storage_service"):
        storage_service.delete_stored_file(test_settings, stored.storage_key)

    assert any(
        rec.levelname == "WARNING" and "PermissionError" in rec.getMessage()
        for rec in caplog.records
    )
    joined_logs = " ".join(rec.getMessage() for rec in caplog.records)
    assert "CONFIDENTIAL_RESUME_CONTENT_12345" not in joined_logs
    assert stored.storage_key not in joined_logs
    assert "simulated access denied" not in joined_logs

    # Clean up the synthetic file with real unlink.
    monkeypatch.setattr(Path, "unlink", real_unlink)
    storage_service.delete_stored_file(test_settings, stored.storage_key)
    assert not storage_service.resolve_safe_path(test_settings, stored.storage_key).exists()


def test_delete_stored_file_ignores_invalid_storage_key(test_settings: Settings) -> None:
    storage_service.delete_stored_file(test_settings, "../outside/escape.txt")


# --- Task 4: AI provider URL validation ---
@pytest.mark.parametrize("environment", ["staging", "production"])
@pytest.mark.parametrize(
    "bad_url",
    [
        "http://api.openai.com/v1",
        "http://generativelanguage.googleapis.com/v1beta",
        "https://localhost:11434/v1",
        "https://sub.localhost/v1",
        "https://127.0.0.1:8080/v1",
        "https://127.1/v1",
        "https://0177.0.0.1/v1",
        "https://0x7f000001/v1",
        "https://[::1]/v1",
        "https://[::ffff:127.0.0.1]/v1",
        "https://0.0.0.0/v1",
        "https://10.0.0.5/v1",
        "https://172.16.0.10/v1",
        "https://192.168.1.20/v1",
        "https://169.254.169.254/latest/meta-data",
        "https://[::ffff:169.254.169.254]/v1",
        "https://[fd00:ec2::254]/v1",
        "https://metadata.google.internal/computeMetadata/v1",
        "https://metadata.goog/v1",
        "https://user:pass@api.openai.com/v1",
        "ftp://api.openai.com/v1",
    ],
)
def test_ai_base_url_rejects_unsafe_targets_in_staging_and_production(
    environment: str,
    bad_url: str,
) -> None:
    settings = _make_settings(
        environment,
        ai_provider="openai",
        ai_api_key=SecretStr("fake-non-secret-key"),
        ai_base_url=bad_url,
    )
    with pytest.raises(ServiceUnavailableError):
        ensure_ai_provider_configured(settings)


@pytest.mark.parametrize("environment", ["staging", "production"])
def test_ai_base_url_accepts_public_https_in_staging_and_production(environment: str) -> None:
    oa = _make_settings(
        environment,
        ai_provider="openai",
        ai_api_key=SecretStr("fake-non-secret-key"),
        ai_base_url="https://api.openai.com/v1",
    )
    assert ensure_ai_provider_configured(oa) == ("openai", "gpt-4o-mini")

    gm = _make_settings(
        environment,
        ai_provider="gemini",
        ai_api_key=SecretStr("fake-non-secret-key"),
        gemini_base_url="https://generativelanguage.googleapis.com/v1beta",
    )
    assert ensure_ai_provider_configured(gm) == ("gemini", "gemini-2.0-flash")


@pytest.mark.parametrize("environment", ["development", "test"])
@pytest.mark.parametrize(
    "local_url",
    [
        "http://localhost:11434/v1",
        "http://127.0.0.1:8080/v1",
        "https://api.openai.com/v1",
    ],
)
def test_ai_base_url_preserves_local_providers_in_dev_and_test(
    environment: str,
    local_url: str,
) -> None:
    settings = _make_settings(environment)
    assert _validate_base_url(local_url, settings=settings, provider="openai") == local_url.rstrip("/")


# --- Task 5: Authentication hardening ---
def test_refresh_and_logout_token_max_length(client: TestClient) -> None:
    ok_token = "a" * 4096
    too_long = "a" * 4097

    assert RefreshTokenRequest(refresh_token=ok_token).refresh_token == ok_token
    assert LogoutRequest(refresh_token=ok_token).refresh_token == ok_token

    with pytest.raises(ValidationError):
        RefreshTokenRequest(refresh_token=too_long)
    with pytest.raises(ValidationError):
        LogoutRequest(refresh_token=too_long)

    assert client.post("/api/v1/auth/refresh", json={"refresh_token": too_long}).status_code == 422
    assert client.post("/api/v1/auth/logout", json={"refresh_token": too_long}).status_code == 422


def test_unknown_email_login_still_runs_bcrypt_verification(
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    calls: list[tuple[str, str]] = []
    real_verify = auth_service.verify_password

    def _spy(plain_password: str, hashed_password: str) -> bool:
        calls.append((plain_password, hashed_password))
        return real_verify(plain_password, hashed_password)

    monkeypatch.setattr(auth_service, "verify_password", _spy)

    resp = client.post(
        "/api/v1/auth/login",
        json={"email": "nobody@example.com", "password": "SomePassword!123"},
    )
    assert resp.status_code == 401
    assert resp.json()["detail"] == "Invalid email or password."
    assert len(calls) == 1
    assert calls[0][1] == auth_service._DUMMY_PASSWORD_HASH
