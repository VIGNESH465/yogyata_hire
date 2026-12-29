"""Phase 3 tests for candidate and recruiter profile management and safe resume handling."""

from __future__ import annotations

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session, sessionmaker

from tests.helpers import (
    create_published_job,
    make_docx_bytes,
    register_and_login_candidate,
    register_and_login_recruiter,
)


def test_candidate_profile_full_crud_and_role_isolation(
    client: TestClient,
    test_session_factory: sessionmaker[Session],
) -> None:
    _, cand_hdr = register_and_login_candidate(client, "c3@example.com")
    _, rec_hdr = register_and_login_recruiter(client, test_session_factory, email="r3@example.com")

    # Recruiter cannot access candidate profile endpoints
    assert client.get("/api/v1/profiles/candidate/me", headers=rec_hdr).status_code == 403

    # Update core profile
    upd = client.patch(
        "/api/v1/profiles/candidate/me",
        headers=cand_hdr,
        json={
            "full_name": "Aarav Updated",
            "headline": "Python & FastAPI Engineer",
            "phone": "+91-9999999999",
            "location": "Hyderabad",
            "bio": "Backend specialist",
            "github_url": "https://github.com/aarav",
        },
    )
    assert upd.status_code == 200
    assert upd.json()["full_name"] == "Aarav Updated"
    assert upd.json()["github_url"] == "https://github.com/aarav"

    # Invalid URL rejected
    bad_url = client.patch(
        "/api/v1/profiles/candidate/me",
        headers=cand_hdr,
        json={"github_url": "javascript:alert(1)"},
    )
    assert bad_url.status_code == 422

    # Education CRUD
    edu = client.post(
        "/api/v1/profiles/candidate/me/educations",
        headers=cand_hdr,
        json={
            "institution": "IIT Madras",
            "degree": "B.Tech",
            "field_of_study": "Computer Science",
            "start_date": "2019-07-01",
            "end_date": "2023-05-01",
        },
    )
    assert edu.status_code == 201
    edu_id = edu.json()["id"]
    assert (
        client.patch(
            f"/api/v1/profiles/candidate/me/educations/{edu_id}",
            headers=cand_hdr,
            json={"grade": "9.1 CGPA"},
        ).json()["grade"]
        == "9.1 CGPA"
    )

    # Skills CRUD + duplicate conflict (case-insensitive)
    skill = client.post(
        "/api/v1/profiles/candidate/me/skills",
        headers=cand_hdr,
        json={"name": "Python", "proficiency": "expert", "years_of_experience": 4.0},
    )
    assert skill.status_code == 201
    dup_skill = client.post(
        "/api/v1/profiles/candidate/me/skills",
        headers=cand_hdr,
        json={"name": "python", "proficiency": "advanced"},
    )
    assert dup_skill.status_code == 409

    # Experience CRUD
    exp = client.post(
        "/api/v1/profiles/candidate/me/experiences",
        headers=cand_hdr,
        json={
            "company_name": "TechCorp",
            "job_title": "Software Engineer",
            "start_date": "2023-06-01",
            "is_current": True,
        },
    )
    assert exp.status_code == 201

    # Portfolio project CRUD
    proj = client.post(
        "/api/v1/profiles/candidate/me/projects",
        headers=cand_hdr,
        json={"title": "Distributed Queue", "tech_stack": ["Python", "Redis"]},
    )
    assert proj.status_code == 201

    # Achievement CRUD
    ach = client.post(
        "/api/v1/profiles/candidate/me/achievements",
        headers=cand_hdr,
        json={"title": "Hackathon Winner", "issuer": "PyCon"},
    )
    assert ach.status_code == 201

    full = client.get("/api/v1/profiles/candidate/me", headers=cand_hdr)
    assert full.status_code == 200
    body = full.json()
    assert len(body["educations"]) == 1
    assert len(body["skills"]) == 1
    assert len(body["experiences"]) == 1
    assert len(body["projects"]) == 1
    assert len(body["achievements"]) == 1

    # Delete entries
    assert client.delete(f"/api/v1/profiles/candidate/me/educations/{edu_id}", headers=cand_hdr).status_code == 200
    assert client.delete(f"/api/v1/profiles/candidate/me/skills/{skill.json()['id']}", headers=cand_hdr).status_code == 200
    assert client.delete(f"/api/v1/profiles/candidate/me/experiences/{exp.json()['id']}", headers=cand_hdr).status_code == 200
    assert client.delete(f"/api/v1/profiles/candidate/me/projects/{proj.json()['id']}", headers=cand_hdr).status_code == 200
    assert client.delete(f"/api/v1/profiles/candidate/me/achievements/{ach.json()['id']}", headers=cand_hdr).status_code == 200


def test_recruiter_profile_update_allowed_while_pending(
    client: TestClient,
    test_session_factory: sessionmaker[Session],
) -> None:
    _, rec_hdr = register_and_login_recruiter(
        client, test_session_factory, email="pending_prof@example.com", approve=False
    )
    upd = client.patch(
        "/api/v1/profiles/recruiter/me",
        headers=rec_hdr,
        json={
            "company_description": "Building next-gen AI tools.",
            "industry": "Software",
            "company_website": "https://acmetalent.example.com",
            "company_size": "51-200",
            "company_location": "Bengaluru",
            "contact_email": "hr@acmetalent.example.com",
            "contact_phone": "+91-80-12345678",
        },
    )
    assert upd.status_code == 200
    data = upd.json()
    assert data["approval_status"] == "pending"
    assert data["industry"] == "Software"
    assert data["company_size"] == "51-200"


def test_resume_upload_validation_and_authorized_downloads(
    client: TestClient,
    test_session_factory: sessionmaker[Session],
) -> None:
    _, c1_hdr = register_and_login_candidate(client, "resume1@example.com")
    _, c2_hdr = register_and_login_candidate(client, "resume2@example.com")
    _, rec1_hdr = register_and_login_recruiter(client, test_session_factory, email="rec_r1@example.com")
    _, rec2_hdr = register_and_login_recruiter(client, test_session_factory, email="rec_r2@example.com")

    # Reject unsupported file extension
    bad_ext = client.post(
        "/api/v1/profiles/candidate/me/resumes",
        headers=c1_hdr,
        files={"file": ("evil.exe", b"MZbinary", "application/octet-stream")},
    )
    assert bad_ext.status_code == 400

    # Reject spoofed PDF magic bytes
    bad_pdf = client.post(
        "/api/v1/profiles/candidate/me/resumes",
        headers=c1_hdr,
        files={"file": ("fake.pdf", b"not-a-pdf", "application/pdf")},
    )
    assert bad_pdf.status_code == 400

    # Upload valid TXT resume
    txt_resp = client.post(
        "/api/v1/profiles/candidate/me/resumes",
        headers=c1_hdr,
        files={"file": ("resume.txt", b"Python FastAPI PostgreSQL 4 years experience", "text/plain")},
    )
    assert txt_resp.status_code == 201
    txt_id = txt_resp.json()["id"]
    assert txt_resp.json()["extraction_status"] == "completed"

    # Upload valid DOCX resume
    docx_bytes = make_docx_bytes("Experienced Python and Docker engineer")
    docx_resp = client.post(
        "/api/v1/profiles/candidate/me/resumes",
        headers=c1_hdr,
        files={
            "file": (
                "resume.docx",
                docx_bytes,
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            )
        },
        data={"set_primary": "false"},
    )
    assert docx_resp.status_code == 201
    assert docx_resp.json()["extraction_status"] == "completed"

    # Owner can download
    dl_owner = client.get(f"/api/v1/profiles/resumes/{txt_id}/download", headers=c1_hdr)
    assert dl_owner.status_code == 200
    assert b"FastAPI" in dl_owner.content

    # Other candidate & uninvolved recruiter blocked
    assert client.get(f"/api/v1/profiles/resumes/{txt_id}/download", headers=c2_hdr).status_code == 403
    assert client.get(f"/api/v1/profiles/resumes/{txt_id}/download", headers=rec1_hdr).status_code == 403

    # Once candidate applies to rec1's job, rec1 may download; rec2 still blocked
    job = create_published_job(client, rec1_hdr)
    app_resp = client.post(
        "/api/v1/applications",
        headers=c1_hdr,
        json={"job_id": job["id"], "resume_id": txt_id},
    )
    assert app_resp.status_code == 201
    assert client.get(f"/api/v1/profiles/resumes/{txt_id}/download", headers=rec1_hdr).status_code == 200
    assert client.get(f"/api/v1/profiles/resumes/{txt_id}/download", headers=rec2_hdr).status_code == 403

    # Candidate can set primary and delete resume
    docx_id = docx_resp.json()["id"]
    assert client.patch(f"/api/v1/profiles/candidate/me/resumes/{docx_id}/primary", headers=c1_hdr).json()["is_primary"] is True
    assert client.delete(f"/api/v1/profiles/candidate/me/resumes/{docx_id}", headers=c1_hdr).status_code == 200
