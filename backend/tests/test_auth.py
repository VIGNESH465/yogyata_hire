"""Tests for registration, login, token refresh/rotation, logout, and /auth/me."""

from __future__ import annotations

from datetime import timedelta

from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import Settings
from app.core.security import create_refresh_token, hash_token
from app.models.enums import AccountStatus, RecruiterApprovalStatus, UserRole
from app.models.refresh_token import RefreshToken
from app.models.user import User


def _register_candidate(client: TestClient, email: str = "candidate@example.com") -> dict:
    response = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Aarav Nair",
            "email": email,
            "password": "StrongPassword!123",
            "role": "candidate",
            "headline": "Frontend Developer Candidate",
            "location": "Bengaluru",
        },
    )
    assert response.status_code == 201, response.text
    return response.json()


def _register_recruiter(client: TestClient, email: str = "recruiter@example.com") -> dict:
    response = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Priya Menon",
            "email": email,
            "password": "StrongPassword!123",
            "role": "recruiter",
            "company_name": "Nimbus Labs",
            "job_title": "Talent Acquisition Lead",
        },
    )
    assert response.status_code == 201, response.text
    return response.json()


def _login(client: TestClient, email: str, password: str = "StrongPassword!123"):
    return client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": password},
    )


def test_candidate_registration_creates_active_user_and_profile(
    client: TestClient,
    test_db_session: Session,
) -> None:
    data = _register_candidate(client, "  Aarav@Example.COM ")

    assert data["email"] == "aarav@example.com"
    assert data["role"] == "candidate"
    assert data["account_status"] == "active"
    assert data["approval_status"] is None
    assert data["candidate_profile"]["headline"] == "Frontend Developer Candidate"
    assert data["candidate_profile"]["location"] == "Bengaluru"
    assert data["recruiter_profile"] is None
    assert "password_hash" not in data
    assert "password" not in data

    user = test_db_session.execute(
        select(User).where(User.email == "aarav@example.com")
    ).scalar_one()
    assert user.password_hash != "StrongPassword!123"


def test_recruiter_registration_starts_pending_and_requires_company(
    client: TestClient,
) -> None:
    missing_company = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "No Company Recruiter",
            "email": "nocompany@example.com",
            "password": "StrongPassword!123",
            "role": "recruiter",
        },
    )
    assert missing_company.status_code == 422

    data = _register_recruiter(client)
    assert data["role"] == "recruiter"
    assert data["account_status"] == "active"
    assert data["approval_status"] == "pending"
    assert data["recruiter_profile"]["company_name"] == "Nimbus Labs"
    assert data["recruiter_profile"]["approval_status"] == "pending"
    assert data["candidate_profile"] is None


def test_public_admin_registration_is_rejected(client: TestClient) -> None:
    response = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Bad Admin",
            "email": "admin@example.com",
            "password": "StrongPassword!123",
            "role": "admin",
        },
    )
    assert response.status_code == 422


def test_duplicate_email_registration_returns_conflict(client: TestClient) -> None:
    _register_candidate(client, "dup@example.com")

    dup = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Duplicate User",
            "email": "DUP@example.com",
            "password": "AnotherPassword!123",
            "role": "candidate",
        },
    )
    assert dup.status_code == 409


def test_login_success_and_failure_cases(
    client: TestClient,
    test_session_factory: sessionmaker[Session],
) -> None:
    _register_candidate(client, "login@example.com")

    ok = _login(client, "LOGIN@example.com")
    assert ok.status_code == 200
    body = ok.json()
    assert body["token_type"] == "bearer"
    assert body["expires_in"] > 0
    assert body["access_token"]
    assert body["refresh_token"]
    assert body["user"]["email"] == "login@example.com"
    assert body["user"]["role"] == "candidate"
    assert body["user"]["account_status"] == "active"
    assert body["user"]["last_login_at"] is not None

    wrong_pw = _login(client, "login@example.com", "WrongPassword!123")
    assert wrong_pw.status_code == 401

    unknown = _login(client, "nobody@example.com")
    assert unknown.status_code == 401

    # Deactivate account and verify login is denied with 403.
    with test_session_factory() as db:
        user = db.execute(select(User).where(User.email == "login@example.com")).scalar_one()
        user.account_status = AccountStatus.INACTIVE
        db.commit()

    inactive_login = _login(client, "login@example.com")
    assert inactive_login.status_code == 403


def test_refresh_token_is_hashed_rotated_and_reuse_revokes_sessions(
    client: TestClient,
    test_db_session: Session,
) -> None:
    _register_candidate(client, "rotate@example.com")
    login_resp = _login(client, "rotate@example.com")
    assert login_resp.status_code == 200
    first_refresh = login_resp.json()["refresh_token"]

    # Raw token must never be stored in DB.
    stored = test_db_session.execute(select(RefreshToken)).scalars().all()
    assert len(stored) == 1
    assert stored[0].token_hash == hash_token(first_refresh)
    assert stored[0].token_hash != first_refresh

    refresh_resp = client.post(
        "/api/v1/auth/refresh",
        json={"refresh_token": first_refresh},
    )
    assert refresh_resp.status_code == 200
    second_refresh = refresh_resp.json()["refresh_token"]
    assert second_refresh != first_refresh

    # Reusing the rotated token must fail AND revoke the newly issued token.
    reuse_resp = client.post(
        "/api/v1/auth/refresh",
        json={"refresh_token": first_refresh},
    )
    assert reuse_resp.status_code == 401

    follow_up = client.post(
        "/api/v1/auth/refresh",
        json={"refresh_token": second_refresh},
    )
    assert follow_up.status_code == 401


def test_expired_refresh_token_is_rejected(
    client: TestClient,
    test_settings: Settings,
) -> None:
    user = _register_candidate(client, "expired@example.com")
    expired = create_refresh_token(
        subject=user["id"],
        expires_delta=timedelta(seconds=-10),
        settings=test_settings,
    )
    response = client.post(
        "/api/v1/auth/refresh",
        json={"refresh_token": expired},
    )
    assert response.status_code == 401


def test_logout_revokes_refresh_token(client: TestClient) -> None:
    _register_candidate(client, "logout@example.com")
    tokens = _login(client, "logout@example.com").json()
    refresh_token = tokens["refresh_token"]

    logout_resp = client.post(
        "/api/v1/auth/logout",
        json={"refresh_token": refresh_token},
    )
    assert logout_resp.status_code == 200
    assert logout_resp.json()["message"] == "Logged out successfully."

    # Revoked refresh token cannot be reused.
    refresh_after_logout = client.post(
        "/api/v1/auth/refresh",
        json={"refresh_token": refresh_token},
    )
    assert refresh_after_logout.status_code == 401

    # Logout with invalid token fails with 401.
    bad_logout = client.post(
        "/api/v1/auth/logout",
        json={"refresh_token": "invalid.token.here"},
    )
    assert bad_logout.status_code == 401


def test_auth_me_returns_user_and_rejects_invalid_tokens(client: TestClient) -> None:
    _register_candidate(client, "me@example.com")
    tokens = _login(client, "me@example.com").json()

    me_ok = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {tokens['access_token']}"},
    )
    assert me_ok.status_code == 200
    assert me_ok.json()["email"] == "me@example.com"
    assert me_ok.json()["candidate_profile"] is not None

    # Missing header -> 401
    assert client.get("/api/v1/auth/me").status_code == 401

    # Refresh token must not work as Bearer access token -> 401
    refresh_as_access = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {tokens['refresh_token']}"},
    )
    assert refresh_as_access.status_code == 401

    # Invalid token -> 401
    invalid = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": "Bearer not-a-valid-jwt"},
    )
    assert invalid.status_code == 401


def test_pending_recruiter_login_shows_pending_status(client: TestClient) -> None:
    _register_recruiter(client, "pending@example.com")
    login_resp = _login(client, "pending@example.com")

    assert login_resp.status_code == 200
    body = login_resp.json()
    assert body["user"]["role"] == UserRole.RECRUITER.value
    assert body["user"]["approval_status"] == RecruiterApprovalStatus.PENDING.value
