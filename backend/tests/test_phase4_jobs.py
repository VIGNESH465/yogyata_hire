"""Comprehensive Phase 4 test suite for Job Management & Candidate Discovery."""

from __future__ import annotations

from uuid import uuid4

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session, sessionmaker

from app.scripts.bootstrap_admin import create_admin_user
from tests.helpers import (
    auth_headers,
    create_published_job,
    register_and_login_candidate,
    register_and_login_recruiter,
)


def _admin_headers(
    client: TestClient,
    test_session_factory: sessionmaker[Session],
    email: str = "p4_admin@yogyata.local",
) -> dict[str, str]:
    with test_session_factory() as db:
        create_admin_user(db, email, "Phase4 Admin", "AdminPassword!123")
    resp = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": "AdminPassword!123"},
    )
    assert resp.status_code == 200, resp.text
    return auth_headers(resp.json()["access_token"])


def test_job_creation_validation_and_skill_deduplication(
    client: TestClient,
    test_session_factory: sessionmaker[Session],
) -> None:
    _, rec_hdr = register_and_login_recruiter(client, test_session_factory, email="p4_val_r@example.com")

    base = {
        "title": "  ML Engineer  ",
        "description": "  Build ML pipelines with Python and FastAPI.  ",
        "location": "  Chennai  ",
        "employment_type": "full_time",
        "salary_currency": "  usd ",
        "required_skills": ["Python", "python", "  ", "FastAPI", "FASTAPI"],
        "preferred_skills": ["Docker", "docker", "Kubernetes"],
    }
    created = client.post("/api/v1/jobs", json=base, headers=rec_hdr)
    assert created.status_code == 201, created.text
    data = created.json()
    assert data["title"] == "ML Engineer"
    assert data["location"] == "Chennai"
    assert data["salary_currency"] == "USD"
    assert data["required_skills"] == ["Python", "FastAPI"]
    assert data["preferred_skills"] == ["Docker", "Kubernetes"]
    assert data["status"] == "draft"
    assert data["published_at"] is None

    # Whitespace-only required strings rejected before min_length
    assert client.post("/api/v1/jobs", json={**base, "title": "   "}, headers=rec_hdr).status_code == 422
    assert client.post("/api/v1/jobs", json={**base, "description": "          "}, headers=rec_hdr).status_code == 422
    assert client.post("/api/v1/jobs", json={**base, "location": "  "}, headers=rec_hdr).status_code == 422
    assert client.post("/api/v1/jobs", json={**base, "salary_currency": "   "}, headers=rec_hdr).status_code == 422

    # Invalid numeric/range inputs
    assert client.post("/api/v1/jobs", json={**base, "experience_min_years": 5, "experience_max_years": 2}, headers=rec_hdr).status_code == 422
    assert client.post("/api/v1/jobs", json={**base, "salary_min": 200000, "salary_max": 100000}, headers=rec_hdr).status_code == 422
    assert client.post("/api/v1/jobs", json={**base, "salary_min": -10}, headers=rec_hdr).status_code == 422
    assert client.post("/api/v1/jobs", json={**base, "openings_count": 0}, headers=rec_hdr).status_code == 422
    assert client.post("/api/v1/jobs", json={**base, "employment_type": "invalid_type"}, headers=rec_hdr).status_code == 422


def test_job_update_null_validation_and_delete(
    client: TestClient,
    test_session_factory: sessionmaker[Session],
) -> None:
    _, rec_hdr = register_and_login_recruiter(client, test_session_factory, email="p4_upd_r@example.com")
    job = create_published_job(client, rec_hdr, publish_immediately=False)
    job_id = job["id"]

    # Explicit null on non-nullable fields must return 422 (not 500 or silent ignore)
    for field in (
        "title",
        "description",
        "location",
        "is_remote",
        "employment_type",
        "openings_count",
        "salary_currency",
        "required_skills",
        "preferred_skills",
    ):
        resp = client.patch(f"/api/v1/jobs/{job_id}", json={field: None}, headers=rec_hdr)
        assert resp.status_code == 422, f"Expected 422 for {field}=None, got {resp.status_code}"

    # Whitespace-only updates rejected
    assert client.patch(f"/api/v1/jobs/{job_id}", json={"title": "   "}, headers=rec_hdr).status_code == 422
    assert client.patch(f"/api/v1/jobs/{job_id}", json={"location": "  "}, headers=rec_hdr).status_code == 422

    # Valid update with skill deduplication & currency normalization
    upd = client.patch(
        f"/api/v1/jobs/{job_id}",
        json={
            "title": "  Staff Backend Engineer  ",
            "salary_currency": " eur ",
            "required_skills": ["Python", "python", "PostgreSQL", ""],
        },
        headers=rec_hdr,
    )
    assert upd.status_code == 200
    assert upd.json()["title"] == "Staff Backend Engineer"
    assert upd.json()["salary_currency"] == "EUR"
    assert upd.json()["required_skills"] == ["Python", "PostgreSQL"]

    # Contradictory range on partial update rejected
    assert client.patch(
        f"/api/v1/jobs/{job_id}",
        json={"salary_min": 5000000},  # higher than existing salary_max=2800000
        headers=rec_hdr,
    ).status_code == 422

    # Delete removes job completely
    assert client.delete(f"/api/v1/jobs/{job_id}", headers=rec_hdr).status_code == 200
    assert client.get(f"/api/v1/jobs/{job_id}", headers=rec_hdr).status_code == 404


def test_job_status_transitions_and_candidate_visibility(
    client: TestClient,
    test_session_factory: sessionmaker[Session],
) -> None:
    _, rec_hdr = register_and_login_recruiter(client, test_session_factory, email="p4_tr_r@example.com")
    _, cand_hdr = register_and_login_candidate(client, "p4_tr_c@example.com")

    draft = create_published_job(client, rec_hdr, title="Lifecycle Job", publish_immediately=False)
    job_id = draft["id"]

    # Draft cannot be closed before being published
    assert client.post(f"/api/v1/jobs/{job_id}/close", headers=rec_hdr).status_code == 409
    # Draft hidden from candidate listing and detail
    assert client.get("/api/v1/jobs", headers=cand_hdr).json()["total"] == 0
    assert client.get(f"/api/v1/jobs/{job_id}", headers=cand_hdr).status_code == 404

    # Publish -> visible to candidate; duplicate publish -> 409
    pub = client.post(f"/api/v1/jobs/{job_id}/publish", headers=rec_hdr)
    assert pub.status_code == 200
    assert pub.json()["status"] == "published"
    assert pub.json()["published_at"] is not None
    assert client.post(f"/api/v1/jobs/{job_id}/publish", headers=rec_hdr).status_code == 409
    assert client.get("/api/v1/jobs", headers=cand_hdr).json()["total"] == 1
    assert client.get(f"/api/v1/jobs/{job_id}", headers=cand_hdr).status_code == 200

    # Close -> hidden from candidate; duplicate close -> 409; reopen clears closed_at
    closed = client.post(f"/api/v1/jobs/{job_id}/close", headers=rec_hdr)
    assert closed.status_code == 200
    assert closed.json()["status"] == "closed"
    assert closed.json()["closed_at"] is not None
    assert client.post(f"/api/v1/jobs/{job_id}/close", headers=rec_hdr).status_code == 409
    assert client.get("/api/v1/jobs", headers=cand_hdr).json()["total"] == 0
    assert client.get(f"/api/v1/jobs/{job_id}", headers=cand_hdr).status_code == 404

    reopened = client.post(f"/api/v1/jobs/{job_id}/publish", headers=rec_hdr)
    assert reopened.status_code == 200
    assert reopened.json()["closed_at"] is None

    # Archive -> hidden, immutable, cannot publish/close/re-archive
    archived = client.post(f"/api/v1/jobs/{job_id}/archive", headers=rec_hdr)
    assert archived.status_code == 200
    assert archived.json()["status"] == "archived"
    assert client.get("/api/v1/jobs", headers=cand_hdr).json()["total"] == 0
    assert client.get(f"/api/v1/jobs/{job_id}", headers=cand_hdr).status_code == 404
    assert client.post(f"/api/v1/jobs/{job_id}/archive", headers=rec_hdr).status_code == 409
    assert client.post(f"/api/v1/jobs/{job_id}/publish", headers=rec_hdr).status_code == 409
    assert client.post(f"/api/v1/jobs/{job_id}/close", headers=rec_hdr).status_code == 409
    assert client.patch(f"/api/v1/jobs/{job_id}", json={"title": "Edited"}, headers=rec_hdr).status_code == 409


def test_job_search_filters_pagination_and_sorting(
    client: TestClient,
    test_session_factory: sessionmaker[Session],
) -> None:
    _, rec_hdr = register_and_login_recruiter(client, test_session_factory, email="p4_srch_r@example.com")

    j1 = create_published_job(
        client,
        rec_hdr,
        title="Alpha Python API Engineer",
        description="Design distributed FastAPI services.",
        location="Bengaluru",
        is_remote=True,
        employment_type="full_time",
        experience_min_years=3,
        experience_max_years=6,
        salary_min=2000000,
        salary_max=3000000,
        required_skills=["Python", "FastAPI"],
    )
    j2 = create_published_job(
        client,
        rec_hdr,
        title="Beta Data Science Intern",
        description="Train loan risk prediction models.",
        location="Chennai",
        is_remote=False,
        employment_type="internship",
        experience_min_years=0,
        experience_max_years=1,
        salary_min=300000,
        salary_max=500000,
        required_skills=["Python", "Pandas"],
    )
    j3 = create_published_job(
        client,
        rec_hdr,
        title="Gamma React Developer",
        description="Build responsive recruitment dashboards.",
        location="Pune",
        is_remote=True,
        employment_type="contract",
        experience_min_years=2,
        experience_max_years=4,
        salary_min=1000000,
        salary_max=1500000,
        required_skills=["React", "TypeScript"],
    )
    # Non-published job must never appear in public search results
    create_published_job(
        client,
        rec_hdr,
        title="Alpha Draft Python Role",
        publish_immediately=False,
    )

    # Search by title and description
    assert client.get("/api/v1/jobs", params={"search": "loan risk"}).json()["items"][0]["id"] == j2["id"]
    assert client.get("/api/v1/jobs", params={"search": "Alpha"}).json()["total"] == 1

    # Filters
    assert client.get("/api/v1/jobs", params={"location": "Chennai"}).json()["items"][0]["id"] == j2["id"]
    assert client.get("/api/v1/jobs", params={"employment_type": "contract"}).json()["items"][0]["id"] == j3["id"]
    assert client.get("/api/v1/jobs", params={"is_remote": True}).json()["total"] == 2
    assert client.get("/api/v1/jobs", params={"skill": "TypeScript"}).json()["items"][0]["id"] == j3["id"]
    exp4 = client.get("/api/v1/jobs", params={"experience_min": 4}).json()["items"]
    assert {item["id"] for item in exp4} == {j1["id"], j3["id"]}
    assert client.get("/api/v1/jobs", params={"experience_min": 5}).json()["items"][0]["id"] == j1["id"]
    assert client.get("/api/v1/jobs", params={"experience_max": 1}).json()["items"][0]["id"] == j2["id"]
    assert client.get("/api/v1/jobs", params={"salary_min": 2500000}).json()["items"][0]["id"] == j1["id"]
    assert client.get("/api/v1/jobs", params={"salary_max": 600000}).json()["items"][0]["id"] == j2["id"]

    # Contradictory filter ranges -> 422
    assert client.get("/api/v1/jobs", params={"experience_min": 5, "experience_max": 1}).status_code == 422
    assert client.get("/api/v1/jobs", params={"salary_min": 2000000, "salary_max": 500000}).status_code == 422

    # Sorting
    sorted_asc = client.get("/api/v1/jobs", params={"sort_by": "salary_min", "sort_order": "asc"}).json()["items"]
    assert [j["id"] for j in sorted_asc] == [j2["id"], j3["id"], j1["id"]]
    sorted_title = client.get("/api/v1/jobs", params={"sort_by": "title", "sort_order": "desc"}).json()["items"]
    assert [j["id"] for j in sorted_title] == [j3["id"], j2["id"], j1["id"]]

    # Pagination
    p1 = client.get("/api/v1/jobs", params={"sort_by": "title", "sort_order": "asc", "page": 1, "page_size": 2}).json()
    p2 = client.get("/api/v1/jobs", params={"sort_by": "title", "sort_order": "asc", "page": 2, "page_size": 2}).json()
    assert p1["total"] == 3 and p1["total_pages"] == 2 and len(p1["items"]) == 2
    assert p2["total"] == 3 and len(p2["items"]) == 1
    assert p1["items"][0]["id"] == j1["id"]
    assert p2["items"][0]["id"] == j3["id"]


def test_job_authorization_ownership_and_admin_access(
    client: TestClient,
    test_session_factory: sessionmaker[Session],
) -> None:
    _, pending_hdr = register_and_login_recruiter(client, test_session_factory, email="p4_pend@example.com", approve=False)
    _, rec1_hdr = register_and_login_recruiter(client, test_session_factory, email="p4_r1@example.com")
    _, rec2_hdr = register_and_login_recruiter(client, test_session_factory, email="p4_r2@example.com")
    _, cand_hdr = register_and_login_candidate(client, "p4_c@example.com")
    admin_hdr = _admin_headers(client, test_session_factory)

    draft = create_published_job(client, rec1_hdr, title="Private Draft", publish_immediately=False)
    job_id = draft["id"]
    missing_id = str(uuid4())

    # Unauthenticated -> 401 on management endpoints
    assert client.post("/api/v1/jobs", json={}).status_code == 401
    assert client.get("/api/v1/jobs/mine").status_code == 401
    assert client.patch(f"/api/v1/jobs/{job_id}", json={"title": "X"}).status_code == 401
    assert client.post(f"/api/v1/jobs/{job_id}/publish").status_code == 401
    assert client.delete(f"/api/v1/jobs/{job_id}").status_code == 401

    # Pending recruiter, candidate, and admin cannot create/manage jobs via recruiter endpoints
    for hdr in (pending_hdr, cand_hdr, admin_hdr):
        assert client.post(
            "/api/v1/jobs",
            headers=hdr,
            json={"title": "No Access", "description": "Should be denied by RBAC.", "location": "Remote", "employment_type": "full_time"},
        ).status_code == 403
        assert client.get("/api/v1/jobs/mine", headers=hdr).status_code == 403
        assert client.patch(f"/api/v1/jobs/{job_id}", json={"title": "Nope"}, headers=hdr).status_code == 403
        assert client.post(f"/api/v1/jobs/{job_id}/publish", headers=hdr).status_code == 403
        assert client.post(f"/api/v1/jobs/{job_id}/close", headers=hdr).status_code == 403
        assert client.post(f"/api/v1/jobs/{job_id}/archive", headers=hdr).status_code == 403
        assert client.delete(f"/api/v1/jobs/{job_id}", headers=hdr).status_code == 403

    # Cross-recruiter ownership restrictions
    assert client.get(f"/api/v1/jobs/{job_id}", headers=rec2_hdr).status_code == 404
    assert client.patch(f"/api/v1/jobs/{job_id}", json={"title": "Hijacked"}, headers=rec2_hdr).status_code == 403
    assert client.post(f"/api/v1/jobs/{job_id}/publish", headers=rec2_hdr).status_code == 403
    assert client.post(f"/api/v1/jobs/{job_id}/close", headers=rec2_hdr).status_code == 403
    assert client.post(f"/api/v1/jobs/{job_id}/archive", headers=rec2_hdr).status_code == 403
    assert client.delete(f"/api/v1/jobs/{job_id}", headers=rec2_hdr).status_code == 403

    # Admin can inspect unpublished job details read-only per existing authorization design
    admin_view = client.get(f"/api/v1/jobs/{job_id}", headers=admin_hdr)
    assert admin_view.status_code == 200
    assert admin_view.json()["id"] == job_id

    # Invalid / missing job IDs
    assert client.get(f"/api/v1/jobs/{missing_id}").status_code == 404
    assert client.get("/api/v1/jobs/not-a-uuid").status_code == 422

    # Recruiter /mine status filtering
    create_published_job(client, rec1_hdr, title="Published Owned", publish_immediately=True)
    assert client.get("/api/v1/jobs/mine", params={"status": "draft"}, headers=rec1_hdr).json()["total"] == 1
    assert client.get("/api/v1/jobs/mine", params={"status": "published"}, headers=rec1_hdr).json()["total"] == 1
    assert client.get("/api/v1/jobs/mine", headers=rec2_hdr).json()["total"] == 0
