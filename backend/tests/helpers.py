"""Reusable test helpers for registering users, approving recruiters, and building auth headers."""

from __future__ import annotations

import io
import zipfile

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session, sessionmaker

from app.scripts.bootstrap_admin import create_admin_user


def auth_headers(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def register_and_login_candidate(
    client: TestClient,
    email: str = "candidate@example.com",
    full_name: str = "Aarav Candidate",
) -> tuple[dict, dict[str, str]]:
    reg = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": full_name,
            "email": email,
            "password": "StrongPassword!123",
            "role": "candidate",
        },
    )
    assert reg.status_code == 201, reg.text
    login = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": "StrongPassword!123"},
    )
    assert login.status_code == 200, login.text
    return reg.json(), auth_headers(login.json()["access_token"])


def register_and_login_recruiter(
    client: TestClient,
    test_session_factory: sessionmaker[Session],
    *,
    email: str = "recruiter@example.com",
    company_name: str = "Acme Talent",
    approve: bool = True,
    admin_email: str = "admin@yogyata.local",
) -> tuple[dict, dict[str, str]]:
    reg = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Priya Recruiter",
            "email": email,
            "password": "StrongPassword!123",
            "role": "recruiter",
            "company_name": company_name,
        },
    )
    assert reg.status_code == 201, reg.text
    rec_user = reg.json()

    if approve:
        with test_session_factory() as db:
            create_admin_user(
                db=db,
                email=admin_email,
                full_name="Platform Admin",
                password="AdminPassword!123",
            )
        admin_login = client.post(
            "/api/v1/auth/login",
            json={"email": admin_email, "password": "AdminPassword!123"},
        )
        assert admin_login.status_code == 200, admin_login.text
        approve_resp = client.patch(
            f"/api/v1/admin/recruiters/{rec_user['id']}/approve",
            headers=auth_headers(admin_login.json()["access_token"]),
        )
        assert approve_resp.status_code == 200, approve_resp.text

    login = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": "StrongPassword!123"},
    )
    assert login.status_code == 200, login.text
    return rec_user, auth_headers(login.json()["access_token"])


def create_published_job(
    client: TestClient,
    recruiter_headers: dict[str, str],
    **overrides: object,
) -> dict:
    payload: dict[str, object] = {
        "title": "Senior Backend Engineer",
        "description": "Build scalable FastAPI microservices backed by PostgreSQL.",
        "requirements": "3+ years Python, FastAPI, PostgreSQL experience.",
        "location": "Bengaluru",
        "is_remote": True,
        "employment_type": "full_time",
        "experience_min_years": 3,
        "experience_max_years": 6,
        "salary_min": 1800000,
        "salary_max": 2800000,
        "salary_currency": "INR",
        "required_skills": ["Python", "FastAPI", "PostgreSQL"],
        "preferred_skills": ["Docker", "Redis"],
        "education_requirement": "Bachelor degree in Computer Science",
        "publish_immediately": True,
    }
    payload.update(overrides)
    resp = client.post("/api/v1/jobs", json=payload, headers=recruiter_headers)
    assert resp.status_code == 201, resp.text
    return resp.json()


def make_zip_bytes(entries: dict[str, bytes | str]) -> bytes:
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, mode="w", compression=zipfile.ZIP_DEFLATED) as zf:
        for name, content in entries.items():
            raw = content.encode("utf-8") if isinstance(content, str) else content
            zf.writestr(name, raw)
    return buf.getvalue()


def make_docx_bytes(text: str) -> bytes:
    xml = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">'
        f"<w:body><w:p><w:r><w:t>{text}</w:t></w:r></w:p></w:body></w:document>"
    )
    return make_zip_bytes({"word/document.xml": xml})
