"""Tests for role authorization dependencies, pending recruiter restrictions, and admin approval."""

from __future__ import annotations

from uuid import uuid4

from fastapi import Depends, FastAPI
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session, sessionmaker

from app.api.dependencies.auth import (
    require_admin,
    require_approved_recruiter,
    require_candidate,
)
from app.models.enums import UserRole
from app.models.user import User
from app.scripts.bootstrap_admin import create_admin_user


def _register_and_login(
    client: TestClient,
    role: str,
    email: str,
    company_name: str | None = None,
) -> tuple[dict, dict]:
    payload: dict[str, object] = {
        "full_name": f"Test {role.title()}",
        "email": email,
        "password": "StrongPassword!123",
        "role": role,
    }
    if company_name:
        payload["company_name"] = company_name
    reg = client.post("/api/v1/auth/register", json=payload)
    assert reg.status_code == 201, reg.text
    login = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": "StrongPassword!123"},
    )
    assert login.status_code == 200, login.text
    return reg.json(), login.json()


def _create_admin_and_login(
    client: TestClient,
    test_session_factory: sessionmaker[Session],
    email: str = "admin@yogyata.local",
) -> tuple[User, dict]:
    with test_session_factory() as db:
        created, admin_user = create_admin_user(
            db=db,
            email=email,
            full_name="Platform Admin",
            password="AdminPassword!123",
        )
        assert created is True

    login = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": "AdminPassword!123"},
    )
    assert login.status_code == 200, login.text
    return admin_user, login.json()


def _attach_protected_probe_routes(app: FastAPI) -> None:
    @app.get("/_test/candidate-only")
    def candidate_probe(user: User = Depends(require_candidate)) -> dict:
        return {"user_id": str(user.id), "role": user.role.value}

    @app.get("/_test/recruiter-only")
    def recruiter_probe(user: User = Depends(require_approved_recruiter)) -> dict:
        return {"user_id": str(user.id), "role": user.role.value}

    @app.get("/_test/admin-only")
    def admin_probe(user: User = Depends(require_admin)) -> dict:
        return {"user_id": str(user.id), "role": user.role.value}


def test_role_authorization_and_pending_recruiter_restrictions(
    app: FastAPI,
    client: TestClient,
    test_session_factory: sessionmaker[Session],
) -> None:
    _attach_protected_probe_routes(app)

    _, cand_tokens = _register_and_login(client, "candidate", "cand@example.com")
    _, rec_tokens = _register_and_login(
        client, "recruiter", "rec@example.com", company_name="Acme Corp"
    )
    _, admin_tokens = _create_admin_and_login(client, test_session_factory)

    cand_hdr = {"Authorization": f"Bearer {cand_tokens['access_token']}"}
    rec_hdr = {"Authorization": f"Bearer {rec_tokens['access_token']}"}
    admin_hdr = {"Authorization": f"Bearer {admin_tokens['access_token']}"}

    # Candidate-only route
    assert client.get("/_test/candidate-only", headers=cand_hdr).status_code == 200
    assert client.get("/_test/candidate-only", headers=rec_hdr).status_code == 403
    assert client.get("/_test/candidate-only", headers=admin_hdr).status_code == 403

    # Pending recruiter can call /auth/me but CANNOT access recruiter-only routes.
    me_pending = client.get("/api/v1/auth/me", headers=rec_hdr)
    assert me_pending.status_code == 200
    assert me_pending.json()["approval_status"] == "pending"

    rec_blocked = client.get("/_test/recruiter-only", headers=rec_hdr)
    assert rec_blocked.status_code == 403
    assert "pending" in rec_blocked.json()["detail"].lower()

    assert client.get("/_test/recruiter-only", headers=cand_hdr).status_code == 403
    assert client.get("/_test/recruiter-only", headers=admin_hdr).status_code == 403

    # Admin-only route
    assert client.get("/_test/admin-only", headers=admin_hdr).status_code == 200
    assert client.get("/_test/admin-only", headers=cand_hdr).status_code == 403
    assert client.get("/_test/admin-only", headers=rec_hdr).status_code == 403


def test_admin_can_list_and_approve_pending_recruiter(
    app: FastAPI,
    client: TestClient,
    test_session_factory: sessionmaker[Session],
) -> None:
    _attach_protected_probe_routes(app)

    rec_user, rec_tokens = _register_and_login(
        client, "recruiter", "approve_me@example.com", company_name="Orbit Talent"
    )
    admin_user, admin_tokens = _create_admin_and_login(client, test_session_factory)
    admin_hdr = {"Authorization": f"Bearer {admin_tokens['access_token']}"}
    rec_hdr = {"Authorization": f"Bearer {rec_tokens['access_token']}"}

    # Pending list contains the recruiter.
    pending_resp = client.get("/api/v1/admin/recruiters/pending", headers=admin_hdr)
    assert pending_resp.status_code == 200
    pending_list = pending_resp.json()
    assert len(pending_list) == 1
    assert pending_list[0]["user_id"] == rec_user["id"]
    assert pending_list[0]["company_name"] == "Orbit Talent"
    assert pending_list[0]["approval_status"] == "pending"

    # Approve recruiter.
    approve_resp = client.patch(
        f"/api/v1/admin/recruiters/{rec_user['id']}/approve",
        headers=admin_hdr,
        json={"review_note": "Verified company domain."},
    )
    assert approve_resp.status_code == 200
    approved = approve_resp.json()
    assert approved["approval_status"] == "approved"
    assert approved["reviewed_by_user_id"] == str(admin_user.id)
    assert approved["review_note"] == "Verified company domain."

    # Duplicate approval -> 409
    dup_approve = client.patch(
        f"/api/v1/admin/recruiters/{rec_user['id']}/approve",
        headers=admin_hdr,
    )
    assert dup_approve.status_code == 409

    # Pending queue is now empty.
    assert client.get("/api/v1/admin/recruiters/pending", headers=admin_hdr).json() == []

    # Approved recruiter immediately gains recruiter privileges (live DB check).
    assert client.get("/_test/recruiter-only", headers=rec_hdr).status_code == 200


def test_admin_rejection_blocks_recruiter_and_revokes_tokens(
    app: FastAPI,
    client: TestClient,
    test_session_factory: sessionmaker[Session],
) -> None:
    _attach_protected_probe_routes(app)

    rec_user, rec_tokens = _register_and_login(
        client, "recruiter", "reject_me@example.com", company_name="Unverified LLC"
    )
    _, admin_tokens = _create_admin_and_login(client, test_session_factory)
    admin_hdr = {"Authorization": f"Bearer {admin_tokens['access_token']}"}
    rec_hdr = {"Authorization": f"Bearer {rec_tokens['access_token']}"}

    reject_resp = client.patch(
        f"/api/v1/admin/recruiters/{rec_user['id']}/reject",
        headers=admin_hdr,
        json={"review_note": "Could not verify employer."},
    )
    assert reject_resp.status_code == 200
    assert reject_resp.json()["approval_status"] == "rejected"

    # Existing access token immediately blocked.
    assert client.get("/api/v1/auth/me", headers=rec_hdr).status_code == 403
    assert client.get("/_test/recruiter-only", headers=rec_hdr).status_code == 403

    # Existing refresh token revoked.
    refresh_resp = client.post(
        "/api/v1/auth/refresh",
        json={"refresh_token": rec_tokens["refresh_token"]},
    )
    assert refresh_resp.status_code == 401

    # Re-login blocked.
    relogin = client.post(
        "/api/v1/auth/login",
        json={"email": "reject_me@example.com", "password": "StrongPassword!123"},
    )
    assert relogin.status_code == 403


def test_unauthorized_admin_endpoints_and_not_found(
    client: TestClient,
    test_session_factory: sessionmaker[Session],
) -> None:
    cand_user, cand_tokens = _register_and_login(client, "candidate", "c1@example.com")
    _, rec_tokens = _register_and_login(
        client, "recruiter", "r1@example.com", company_name="Beta Inc"
    )
    _, admin_tokens = _create_admin_and_login(client, test_session_factory)

    # Unauthenticated -> 401
    assert client.get("/api/v1/admin/recruiters/pending").status_code == 401

    # Candidate & pending recruiter -> 403
    for token in (cand_tokens["access_token"], rec_tokens["access_token"]):
        hdr = {"Authorization": f"Bearer {token}"}
        assert client.get("/api/v1/admin/recruiters/pending", headers=hdr).status_code == 403
        assert (
            client.patch(
                f"/api/v1/admin/recruiters/{uuid4()}/approve",
                headers=hdr,
            ).status_code
            == 403
        )

    admin_hdr = {"Authorization": f"Bearer {admin_tokens['access_token']}"}
    # Unknown user ID -> 404
    assert (
        client.patch(
            f"/api/v1/admin/recruiters/{uuid4()}/approve",
            headers=admin_hdr,
        ).status_code
        == 404
    )
    # Candidate ID passed to recruiter approval -> 404
    assert (
        client.patch(
            f"/api/v1/admin/recruiters/{cand_user['id']}/approve",
            headers=admin_hdr,
        ).status_code
        == 404
    )


def test_admin_bootstrap_does_not_elevate_existing_user(
    client: TestClient,
    test_session_factory: sessionmaker[Session],
) -> None:
    _register_and_login(client, "candidate", "existing@example.com")

    with test_session_factory() as db:
        created, user = create_admin_user(
            db=db,
            email="existing@example.com",
            full_name="Should Not Promote",
            password="AdminPassword!123",
        )
        assert created is False
        assert user.role == UserRole.CANDIDATE
