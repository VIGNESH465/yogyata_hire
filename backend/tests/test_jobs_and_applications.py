"""Phase 4 & 5 tests for job postings, search/filtering, and job applications."""

from __future__ import annotations

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session, sessionmaker

from tests.helpers import (
    create_published_job,
    register_and_login_candidate,
    register_and_login_recruiter,
)


def test_job_lifecycle_permissions_and_filtering(
    client: TestClient,
    test_session_factory: sessionmaker[Session],
) -> None:
    _, pending_hdr = register_and_login_recruiter(
        client, test_session_factory, email="pend_j@example.com", approve=False
    )
    _, rec1_hdr = register_and_login_recruiter(
        client, test_session_factory, email="rec_j1@example.com", company_name="Alpha Corp"
    )
    _, rec2_hdr = register_and_login_recruiter(
        client, test_session_factory, email="rec_j2@example.com", company_name="Beta Corp"
    )
    _, cand_hdr = register_and_login_candidate(client, "cand_j@example.com")

    # Pending recruiter & candidate cannot create jobs
    job_payload = {
        "title": "Blocked Job",
        "description": "Should not be created by unauthorized user.",
        "location": "Remote",
        "employment_type": "full_time",
    }
    assert client.post("/api/v1/jobs", json=job_payload, headers=pending_hdr).status_code == 403
    assert client.post("/api/v1/jobs", json=job_payload, headers=cand_hdr).status_code == 403

    # Create draft job — hidden from public & other recruiter
    draft = create_published_job(
        client,
        rec1_hdr,
        title="Draft Role",
        publish_immediately=False,
        location="Mumbai",
        is_remote=False,
        salary_min=800000,
        salary_max=1200000,
        required_skills=["Java"],
    )
    assert draft["status"] == "draft"
    assert client.get(f"/api/v1/jobs/{draft['id']}").status_code == 404
    assert client.get(f"/api/v1/jobs/{draft['id']}", headers=cand_hdr).status_code == 404
    assert client.get(f"/api/v1/jobs/{draft['id']}", headers=rec2_hdr).status_code == 404
    assert client.get(f"/api/v1/jobs/{draft['id']}", headers=rec1_hdr).status_code == 200

    # Cross-recruiter modification blocked
    assert client.patch(f"/api/v1/jobs/{draft['id']}", json={"title": "Hacked"}, headers=rec2_hdr).status_code == 403
    assert client.post(f"/api/v1/jobs/{draft['id']}/publish", headers=rec2_hdr).status_code == 403

    # Create published jobs for search/filter checks
    j_py = create_published_job(
        client, rec1_hdr, title="Python API Developer", location="Bengaluru", is_remote=True,
        salary_min=1500000, salary_max=2500000, required_skills=["Python", "FastAPI"],
    )
    create_published_job(
        client, rec2_hdr, title="Frontend Intern", location="Pune", is_remote=False,
        employment_type="internship", salary_min=300000, salary_max=500000,
        experience_min_years=0, experience_max_years=1, required_skills=["React"],
    )

    public_all = client.get("/api/v1/jobs").json()
    assert public_all["total"] == 2

    filtered = client.get(
        "/api/v1/jobs",
        params={"search": "Python", "location": "Bengaluru", "is_remote": True, "skill": "FastAPI", "salary_min": 1500000},
    ).json()
    assert filtered["total"] == 1
    assert filtered["items"][0]["id"] == j_py["id"]

    # Publish -> close -> archive
    assert client.post(f"/api/v1/jobs/{draft['id']}/publish", headers=rec1_hdr).json()["status"] == "published"
    assert client.post(f"/api/v1/jobs/{draft['id']}/close", headers=rec1_hdr).json()["status"] == "closed"
    assert client.post(f"/api/v1/jobs/{draft['id']}/archive", headers=rec1_hdr).json()["status"] == "archived"
    assert client.patch(f"/api/v1/jobs/{draft['id']}", json={"title": "Nope"}, headers=rec1_hdr).status_code == 409

    # Recruiter owns listing
    mine = client.get("/api/v1/jobs/mine", headers=rec1_hdr).json()
    assert mine["total"] == 2

    # Delete job
    assert client.delete(f"/api/v1/jobs/{draft['id']}", headers=rec1_hdr).status_code == 200


def test_job_application_workflow_duplicates_withdraw_and_permissions(
    client: TestClient,
    test_session_factory: sessionmaker[Session],
) -> None:
    _, rec1_hdr = register_and_login_recruiter(client, test_session_factory, email="rec_a1@example.com")
    _, rec2_hdr = register_and_login_recruiter(client, test_session_factory, email="rec_a2@example.com")
    _, c1_hdr = register_and_login_candidate(client, "cand_a1@example.com")
    _, c2_hdr = register_and_login_candidate(client, "cand_a2@example.com")

    job = create_published_job(client, rec1_hdr)

    # Candidate applies
    app1 = client.post(
        "/api/v1/applications",
        headers=c1_hdr,
        json={"job_id": job["id"], "cover_letter": "Excited to join!"},
    )
    assert app1.status_code == 201
    app_id = app1.json()["id"]
    assert app1.json()["status"] == "applied"
    assert len(app1.json()["status_history"]) == 1

    # Duplicate application prevented
    dup = client.post("/api/v1/applications", headers=c1_hdr, json={"job_id": job["id"]})
    assert dup.status_code == 409

    # Ownership enforcement
    assert client.get(f"/api/v1/applications/{app_id}", headers=c2_hdr).status_code == 403
    assert client.get(f"/api/v1/applications/{app_id}", headers=rec2_hdr).status_code == 403
    assert client.get(f"/api/v1/applications/jobs/{job['id']}/applicants", headers=rec2_hdr).status_code == 403

    # Recruiter lists applicants and advances status
    applicants = client.get(f"/api/v1/applications/jobs/{job['id']}/applicants", headers=rec1_hdr).json()
    assert applicants["total"] == 1

    updated = client.patch(
        f"/api/v1/applications/{app_id}/status",
        headers=rec1_hdr,
        json={"status": "shortlisted", "note": "Strong profile match"},
    )
    assert updated.status_code == 200
    assert updated.json()["status"] == "shortlisted"
    assert len(updated.json()["status_history"]) == 2

    # Recruiter cannot set status to withdrawn
    bad_status = client.patch(
        f"/api/v1/applications/{app_id}/status",
        headers=rec1_hdr,
        json={"status": "withdrawn"},
    )
    assert bad_status.status_code == 422

    # Candidate withdraws & cannot withdraw twice
    wd = client.post(f"/api/v1/applications/{app_id}/withdraw", headers=c1_hdr, json={"note": "Accepted elsewhere"})
    assert wd.status_code == 200
    assert wd.json()["status"] == "withdrawn"
    assert client.post(f"/api/v1/applications/{app_id}/withdraw", headers=c1_hdr).status_code == 409
