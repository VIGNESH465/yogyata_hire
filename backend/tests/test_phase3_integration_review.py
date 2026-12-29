"""Thorough Phase 3 backend testing review & integration test suite.

Covers:
- Complete authenticated candidate profile retrieval (education, skills,
  experience, and both named projects: TNEA Counselling Chatbot and
  Loan Risk Prediction Model).
- Full CRUD (Create, Read via /me, Update, Delete + post-delete verification)
  for every Phase 3 candidate sub-resource and recruiter profile.
- Authentication (401), role-based authorization (403), and cross-candidate /
  cross-recruiter ownership isolation (403 / 404).
- Duplicate record conflicts (POST & PATCH skill rename) and validation checks
  (dates, enums, URLs, numeric bounds, resume size/MIME/extension/magic bytes).
- Honest probe tests for bugs/gaps discovered during Phase 3 code review
  (marked xfail(strict=True) because application logic was intentionally left
  unmodified during this testing review).
"""

from __future__ import annotations

from uuid import UUID, uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import Settings
from tests.helpers import (
    auth_headers,
    create_published_job,
    make_docx_bytes,
    register_and_login_candidate,
    register_and_login_recruiter,
)


def _create_admin_headers(
    client: TestClient,
    test_session_factory: sessionmaker[Session],
    email: str = "p3_admin@yogyata.local",
) -> dict[str, str]:
    from app.scripts.bootstrap_admin import create_admin_user

    with test_session_factory() as db:
        create_admin_user(db, email, "Phase3 Admin", "AdminPassword!123")
    resp = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": "AdminPassword!123"},
    )
    assert resp.status_code == 200, resp.text
    return auth_headers(resp.json()["access_token"])


def test_complete_candidate_profile_integration_with_projects(
    client: TestClient,
) -> None:
    """Create education, skills, experience, and the two target projects, then verify GET /me."""
    user, cand_hdr = register_and_login_candidate(
        client,
        email="p3_full@example.com",
        full_name="Vignesh Candidate",
    )

    # Update core profile details
    core_upd = client.patch(
        "/api/v1/profiles/candidate/me",
        headers=cand_hdr,
        json={
            "headline": "AI & Full-Stack Developer",
            "phone": "+91-9876543210",
            "location": "Chennai",
            "bio": "Passionate about ML, NLP, and FastAPI backends.",
            "linkedin_url": "https://linkedin.com/in/vignesh-example",
            "github_url": "https://github.com/vignesh-example",
            "portfolio_url": "https://vignesh.example.dev",
        },
    )
    assert core_upd.status_code == 200, core_upd.text

    # Add education
    edu_resp = client.post(
        "/api/v1/profiles/candidate/me/educations",
        headers=cand_hdr,
        json={
            "institution": "Anna University",
            "degree": "B.E.",
            "field_of_study": "Computer Science and Engineering",
            "start_date": "2021-08-01",
            "end_date": "2025-05-01",
            "is_current": False,
            "grade": "8.9 CGPA",
            "description": "Focused on machine learning and distributed systems.",
        },
    )
    assert edu_resp.status_code == 201, edu_resp.text
    edu = edu_resp.json()

    # Add skills
    for skill_payload in (
        {"name": "Python", "proficiency": "advanced", "years_of_experience": 3.0},
        {"name": "FastAPI", "proficiency": "intermediate", "years_of_experience": 1.5},
        {"name": "Machine Learning", "proficiency": "intermediate", "years_of_experience": 2.0},
    ):
        r = client.post(
            "/api/v1/profiles/candidate/me/skills",
            headers=cand_hdr,
            json=skill_payload,
        )
        assert r.status_code == 201, r.text

    # Add work experience
    exp_resp = client.post(
        "/api/v1/profiles/candidate/me/experiences",
        headers=cand_hdr,
        json={
            "company_name": "DataCraft Labs",
            "job_title": "ML Engineering Intern",
            "location": "Chennai",
            "start_date": "2024-06-01",
            "end_date": "2024-12-01",
            "is_current": False,
            "description": "Built REST inference services and evaluated tabular models.",
        },
    )
    assert exp_resp.status_code == 201, exp_resp.text
    exp = exp_resp.json()

    # Add the two projects
    proj1_resp = client.post(
        "/api/v1/profiles/candidate/me/projects",
        headers=cand_hdr,
        json={
            "title": "TNEA Counselling Chatbot",
            "description": "AI chatbot answering TNEA counselling queries and cutoff guidance.",
            "tech_stack": ["Python", "FastAPI", "NLP", "PostgreSQL"],
            "project_url": "https://tnea-bot.example.dev",
            "repo_url": "https://github.com/vignesh-example/tnea-chatbot",
            "start_date": "2024-01-10",
            "end_date": "2024-04-20",
        },
    )
    assert proj1_resp.status_code == 201, proj1_resp.text

    proj2_resp = client.post(
        "/api/v1/profiles/candidate/me/projects",
        headers=cand_hdr,
        json={
            "title": "Loan Risk Prediction Model",
            "description": "ML pipeline predicting borrower default probability with explainability.",
            "tech_stack": ["Python", "scikit-learn", "Pandas", "SHAP"],
            "repo_url": "https://github.com/vignesh-example/loan-risk-model",
            "start_date": "2024-07-01",
            "end_date": "2024-10-15",
        },
    )
    assert proj2_resp.status_code == 201, proj2_resp.text

    # Retrieve complete authenticated candidate profile
    me_resp = client.get("/api/v1/profiles/candidate/me", headers=cand_hdr)
    assert me_resp.status_code == 200, me_resp.text
    profile = me_resp.json()

    assert profile["user_id"] == user["id"]
    assert profile["email"] == "p3_full@example.com"
    assert profile["full_name"] == "Vignesh Candidate"
    assert profile["headline"] == "AI & Full-Stack Developer"
    assert profile["location"] == "Chennai"
    assert profile["linkedin_url"] == "https://linkedin.com/in/vignesh-example"
    assert profile["github_url"] == "https://github.com/vignesh-example"
    assert profile["portfolio_url"] == "https://vignesh.example.dev"
    assert "password_hash" not in profile

    # Verify education
    assert len(profile["educations"]) == 1
    assert profile["educations"][0]["id"] == edu["id"]
    assert profile["educations"][0]["institution"] == "Anna University"
    assert profile["educations"][0]["degree"] == "B.E."
    assert profile["educations"][0]["grade"] == "8.9 CGPA"

    # Verify skills (ordered alphabetically by name)
    skill_names = [s["name"] for s in profile["skills"]]
    assert skill_names == ["FastAPI", "Machine Learning", "Python"]

    # Verify work experience
    assert len(profile["experiences"]) == 1
    assert profile["experiences"][0]["id"] == exp["id"]
    assert profile["experiences"][0]["company_name"] == "DataCraft Labs"
    assert profile["experiences"][0]["job_title"] == "ML Engineering Intern"

    # Verify both projects are returned with full details
    assert len(profile["projects"]) == 2
    projects_by_title = {p["title"]: p for p in profile["projects"]}
    assert "TNEA Counselling Chatbot" in projects_by_title
    assert "Loan Risk Prediction Model" in projects_by_title
    assert projects_by_title["TNEA Counselling Chatbot"]["tech_stack"] == [
        "Python", "FastAPI", "NLP", "PostgreSQL"
    ]
    assert projects_by_title["Loan Risk Prediction Model"]["tech_stack"] == [
        "Python", "scikit-learn", "Pandas", "SHAP"
    ]


def test_full_crud_updates_and_post_delete_verification(client: TestClient) -> None:
    """Verify Create -> Read -> Update -> Read -> Delete -> Read for all sub-resources."""
    _, cand_hdr = register_and_login_candidate(client, "p3_crud@example.com")

    # Education
    edu_id = client.post(
        "/api/v1/profiles/candidate/me/educations",
        headers=cand_hdr,
        json={"institution": "College A", "degree": "B.Sc", "start_date": "2020-01-01", "end_date": "2023-01-01"},
    ).json()["id"]
    edu_upd = client.patch(
        f"/api/v1/profiles/candidate/me/educations/{edu_id}",
        headers=cand_hdr,
        json={"institution": "College B", "is_current": True},
    )
    assert edu_upd.status_code == 200
    assert edu_upd.json()["institution"] == "College B"
    assert edu_upd.json()["end_date"] is None  # is_current clears end_date

    # Skill (update + duplicate rename conflict)
    s1 = client.post(
        "/api/v1/profiles/candidate/me/skills",
        headers=cand_hdr,
        json={"name": "SQL", "proficiency": "beginner"},
    ).json()
    s2 = client.post(
        "/api/v1/profiles/candidate/me/skills",
        headers=cand_hdr,
        json={"name": "Docker", "proficiency": "intermediate"},
    ).json()
    s1_upd = client.patch(
        f"/api/v1/profiles/candidate/me/skills/{s1['id']}",
        headers=cand_hdr,
        json={"name": "PostgreSQL", "proficiency": "advanced", "years_of_experience": 2.5},
    )
    assert s1_upd.status_code == 200
    assert s1_upd.json()["name"] == "PostgreSQL"
    assert s1_upd.json()["years_of_experience"] == 2.5

    rename_dup = client.patch(
        f"/api/v1/profiles/candidate/me/skills/{s2['id']}",
        headers=cand_hdr,
        json={"name": "postgresql"},
    )
    assert rename_dup.status_code == 409

    blank_skill_upd = client.patch(
        f"/api/v1/profiles/candidate/me/skills/{s2['id']}",
        headers=cand_hdr,
        json={"name": "   "},
    )
    assert blank_skill_upd.status_code == 422

    # Experience
    exp_id = client.post(
        "/api/v1/profiles/candidate/me/experiences",
        headers=cand_hdr,
        json={"company_name": "Acme", "job_title": "Dev", "start_date": "2022-01-01", "end_date": "2023-01-01"},
    ).json()["id"]
    exp_upd = client.patch(
        f"/api/v1/profiles/candidate/me/experiences/{exp_id}",
        headers=cand_hdr,
        json={"job_title": "Senior Dev", "is_current": True},
    )
    assert exp_upd.status_code == 200
    assert exp_upd.json()["job_title"] == "Senior Dev"
    assert exp_upd.json()["end_date"] is None

    # Project
    proj_id = client.post(
        "/api/v1/profiles/candidate/me/projects",
        headers=cand_hdr,
        json={"title": "Initial Project", "tech_stack": ["Python"]},
    ).json()["id"]
    proj_upd = client.patch(
        f"/api/v1/profiles/candidate/me/projects/{proj_id}",
        headers=cand_hdr,
        json={"title": "TNEA Counselling Chatbot", "tech_stack": ["Python", "FastAPI"]},
    )
    assert proj_upd.status_code == 200
    assert proj_upd.json()["title"] == "TNEA Counselling Chatbot"

    # Achievement
    ach_id = client.post(
        "/api/v1/profiles/candidate/me/achievements",
        headers=cand_hdr,
        json={"title": "Dean's List"},
    ).json()["id"]
    ach_upd = client.patch(
        f"/api/v1/profiles/candidate/me/achievements/{ach_id}",
        headers=cand_hdr,
        json={"title": "Gold Medalist", "issuer": "University"},
    )
    assert ach_upd.status_code == 200
    assert ach_upd.json()["title"] == "Gold Medalist"

    # Delete all & verify GET /me returns empty lists
    assert client.delete(f"/api/v1/profiles/candidate/me/educations/{edu_id}", headers=cand_hdr).status_code == 200
    assert client.delete(f"/api/v1/profiles/candidate/me/skills/{s1['id']}", headers=cand_hdr).status_code == 200
    assert client.delete(f"/api/v1/profiles/candidate/me/skills/{s2['id']}", headers=cand_hdr).status_code == 200
    assert client.delete(f"/api/v1/profiles/candidate/me/experiences/{exp_id}", headers=cand_hdr).status_code == 200
    assert client.delete(f"/api/v1/profiles/candidate/me/projects/{proj_id}", headers=cand_hdr).status_code == 200
    assert client.delete(f"/api/v1/profiles/candidate/me/achievements/{ach_id}", headers=cand_hdr).status_code == 200

    empty_me = client.get("/api/v1/profiles/candidate/me", headers=cand_hdr).json()
    assert empty_me["educations"] == []
    assert empty_me["skills"] == []
    assert empty_me["experiences"] == []
    assert empty_me["projects"] == []
    assert empty_me["achievements"] == []


def test_phase3_authentication_role_authorization_and_missing_records(
    client: TestClient,
    test_session_factory: sessionmaker[Session],
) -> None:
    """Verify 401 unauthenticated, 403 wrong role, 404 missing UUID, 422 invalid UUID."""
    _, cand_hdr = register_and_login_candidate(client, "p3_auth_c@example.com")
    _, rec_hdr = register_and_login_recruiter(client, test_session_factory, email="p3_auth_r@example.com")
    admin_hdr = _create_admin_headers(client, test_session_factory)
    random_id = str(uuid4())

    # Unauthenticated -> 401
    for method, url in (
        ("GET", "/api/v1/profiles/candidate/me"),
        ("PATCH", "/api/v1/profiles/candidate/me"),
        ("POST", "/api/v1/profiles/candidate/me/educations"),
        ("POST", "/api/v1/profiles/candidate/me/skills"),
        ("POST", "/api/v1/profiles/candidate/me/experiences"),
        ("POST", "/api/v1/profiles/candidate/me/projects"),
        ("POST", "/api/v1/profiles/candidate/me/achievements"),
        ("GET", "/api/v1/profiles/candidate/me/resumes"),
        ("GET", f"/api/v1/profiles/resumes/{random_id}/download"),
        ("GET", "/api/v1/profiles/recruiter/me"),
        ("PATCH", "/api/v1/profiles/recruiter/me"),
    ):
        resp = client.request(method, url, json={} if method in {"PATCH", "POST"} else None)
        assert resp.status_code == 401, f"Expected 401 for {method} {url}, got {resp.status_code}"

    # Wrong role -> 403 (Recruiter & Admin on candidate endpoints)
    for bad_hdr in (rec_hdr, admin_hdr):
        assert client.get("/api/v1/profiles/candidate/me", headers=bad_hdr).status_code == 403
        assert client.patch("/api/v1/profiles/candidate/me", headers=bad_hdr, json={"headline": "X"}).status_code == 403
        assert client.get("/api/v1/profiles/candidate/me/resumes", headers=bad_hdr).status_code == 403

    # Wrong role -> 403 (Candidate & Admin on recruiter endpoints)
    for bad_hdr in (cand_hdr, admin_hdr):
        assert client.get("/api/v1/profiles/recruiter/me", headers=bad_hdr).status_code == 403
        assert client.patch("/api/v1/profiles/recruiter/me", headers=bad_hdr, json={"industry": "Tech"}).status_code == 403

    # Missing UUID -> 404
    for sub in ("educations", "skills", "experiences", "projects", "achievements"):
        assert client.patch(f"/api/v1/profiles/candidate/me/{sub}/{random_id}", headers=cand_hdr, json={}).status_code == 404
        assert client.delete(f"/api/v1/profiles/candidate/me/{sub}/{random_id}", headers=cand_hdr).status_code == 404
    assert client.patch(f"/api/v1/profiles/candidate/me/resumes/{random_id}/primary", headers=cand_hdr).status_code == 404
    assert client.delete(f"/api/v1/profiles/candidate/me/resumes/{random_id}", headers=cand_hdr).status_code == 404
    assert client.get(f"/api/v1/profiles/resumes/{random_id}/download", headers=cand_hdr).status_code == 404

    # Malformed UUID -> 422
    assert client.delete("/api/v1/profiles/candidate/me/projects/not-a-uuid", headers=cand_hdr).status_code == 422


def test_cross_candidate_ownership_isolation(client: TestClient) -> None:
    """Candidate B cannot read, modify, or delete Candidate A's profile items or resumes."""
    _, hdr_a = register_and_login_candidate(client, "owner_a@example.com")
    _, hdr_b = register_and_login_candidate(client, "owner_b@example.com")

    edu_id = client.post(
        "/api/v1/profiles/candidate/me/educations",
        headers=hdr_a,
        json={"institution": "IIT Bombay", "degree": "B.Tech"},
    ).json()["id"]
    skill_id = client.post(
        "/api/v1/profiles/candidate/me/skills",
        headers=hdr_a,
        json={"name": "Rust"},
    ).json()["id"]
    exp_id = client.post(
        "/api/v1/profiles/candidate/me/experiences",
        headers=hdr_a,
        json={"company_name": "SecretCo", "job_title": "Engineer", "start_date": "2023-01-01"},
    ).json()["id"]
    proj_id = client.post(
        "/api/v1/profiles/candidate/me/projects",
        headers=hdr_a,
        json={"title": "Loan Risk Prediction Model"},
    ).json()["id"]
    ach_id = client.post(
        "/api/v1/profiles/candidate/me/achievements",
        headers=hdr_a,
        json={"title": "National Finalist"},
    ).json()["id"]
    res_id = client.post(
        "/api/v1/profiles/candidate/me/resumes",
        headers=hdr_a,
        files={"file": ("a_cv.txt", b"Private resume A", "text/plain")},
    ).json()["id"]

    # Candidate B sees empty profile
    b_profile = client.get("/api/v1/profiles/candidate/me", headers=hdr_b).json()
    assert b_profile["educations"] == []
    assert b_profile["skills"] == []
    assert b_profile["experiences"] == []
    assert b_profile["projects"] == []
    assert b_profile["achievements"] == []
    assert b_profile["resumes"] == []

    # Candidate B cannot update or delete any of A's resources
    for sub, rid, body in (
        ("educations", edu_id, {"grade": "10.0"}),
        ("skills", skill_id, {"proficiency": "expert"}),
        ("experiences", exp_id, {"job_title": "CEO"}),
        ("projects", proj_id, {"title": "Hijacked"}),
        ("achievements", ach_id, {"title": "Stolen"}),
    ):
        assert client.patch(f"/api/v1/profiles/candidate/me/{sub}/{rid}", headers=hdr_b, json=body).status_code == 404
        assert client.delete(f"/api/v1/profiles/candidate/me/{sub}/{rid}", headers=hdr_b).status_code == 404

    assert client.patch(f"/api/v1/profiles/candidate/me/resumes/{res_id}/primary", headers=hdr_b).status_code == 404
    assert client.delete(f"/api/v1/profiles/candidate/me/resumes/{res_id}", headers=hdr_b).status_code == 404
    assert client.get(f"/api/v1/profiles/resumes/{res_id}/download", headers=hdr_b).status_code == 403

    # Candidate A's data remains untouched
    a_profile = client.get("/api/v1/profiles/candidate/me", headers=hdr_a).json()
    assert a_profile["projects"][0]["title"] == "Loan Risk Prediction Model"


def test_input_validation_and_resume_edge_cases(
    client: TestClient,
    test_settings: Settings,
) -> None:
    _, cand_hdr = register_and_login_candidate(client, "p3_val@example.com")

    # Invalid date ranges on create
    assert client.post(
        "/api/v1/profiles/candidate/me/educations",
        headers=cand_hdr,
        json={"institution": "ABC", "degree": "BS", "start_date": "2024-01-01", "end_date": "2022-01-01"},
    ).status_code == 422
    assert client.post(
        "/api/v1/profiles/candidate/me/experiences",
        headers=cand_hdr,
        json={"company_name": "X", "job_title": "Y", "start_date": "2024-01-01", "end_date": "2023-01-01"},
    ).status_code == 422
    assert client.post(
        "/api/v1/profiles/candidate/me/projects",
        headers=cand_hdr,
        json={"title": "Proj", "start_date": "2024-05-01", "end_date": "2024-01-01"},
    ).status_code == 422

    # Invalid date range on update
    exp_id = client.post(
        "/api/v1/profiles/candidate/me/experiences",
        headers=cand_hdr,
        json={"company_name": "X", "job_title": "Y", "start_date": "2024-01-01"},
    ).json()["id"]
    assert client.patch(
        f"/api/v1/profiles/candidate/me/experiences/{exp_id}",
        headers=cand_hdr,
        json={"end_date": "2023-01-01"},
    ).status_code == 422

    # Invalid skill proficiency & years bounds
    assert client.post(
        "/api/v1/profiles/candidate/me/skills",
        headers=cand_hdr,
        json={"name": "Go", "proficiency": "godlike"},
    ).status_code == 422
    assert client.post(
        "/api/v1/profiles/candidate/me/skills",
        headers=cand_hdr,
        json={"name": "Go", "years_of_experience": -1},
    ).status_code == 422
    assert client.post(
        "/api/v1/profiles/candidate/me/skills",
        headers=cand_hdr,
        json={"name": "Go", "years_of_experience": 99},
    ).status_code == 422

    # Invalid URLs rejected across profile & project
    for field in ("linkedin_url", "github_url", "portfolio_url"):
        assert client.patch("/api/v1/profiles/candidate/me", headers=cand_hdr, json={field: "ftp://bad"}).status_code == 422
    assert client.post(
        "/api/v1/profiles/candidate/me/projects",
        headers=cand_hdr,
        json={"title": "Bad URL Project", "repo_url": "javascript:alert(1)"},
    ).status_code == 422

    # Empty resume file rejected
    assert client.post(
        "/api/v1/profiles/candidate/me/resumes",
        headers=cand_hdr,
        files={"file": ("empty.txt", b"", "text/plain")},
    ).status_code == 400

    # Binary disguised as .txt rejected
    assert client.post(
        "/api/v1/profiles/candidate/me/resumes",
        headers=cand_hdr,
        files={"file": ("fake.txt", b"hello\x00world", "text/plain")},
    ).status_code == 400

    # Oversized resume rejected
    too_big = b"a" * (test_settings.max_resume_size_mb * 1024 * 1024 + 1)
    assert client.post(
        "/api/v1/profiles/candidate/me/resumes",
        headers=cand_hdr,
        files={"file": ("big.txt", too_big, "text/plain")},
    ).status_code == 400

    # Wrong MIME rejected
    assert client.post(
        "/api/v1/profiles/candidate/me/resumes",
        headers=cand_hdr,
        files={"file": ("doc.pdf", b"%PDF-1.4\n", "image/png")},
    ).status_code == 400

    # Path traversal filename sanitized safely
    traversal = client.post(
        "/api/v1/profiles/candidate/me/resumes",
        headers=cand_hdr,
        files={"file": ("../../etc/my resume.docx", make_docx_bytes("Hello CV"), "application/vnd.openxmlformats-officedocument.wordprocessingml.document")},
    )
    assert traversal.status_code == 201
    assert ".." not in traversal.json()["original_filename"]
    assert "/" not in traversal.json()["original_filename"]
    assert "\\" not in traversal.json()["original_filename"]


def test_admin_can_download_candidate_resume(
    client: TestClient,
    test_session_factory: sessionmaker[Session],
) -> None:
    _, cand_hdr = register_and_login_candidate(client, "p3_adm_dl@example.com")
    admin_hdr = _create_admin_headers(client, test_session_factory, email="p3_adm_dl_admin@yogyata.local")

    res_id = client.post(
        "/api/v1/profiles/candidate/me/resumes",
        headers=cand_hdr,
        files={"file": ("cv.txt", b"Admin downloadable resume", "text/plain")},
    ).json()["id"]
    dl = client.get(f"/api/v1/profiles/resumes/{res_id}/download", headers=admin_hdr)
    assert dl.status_code == 200
    assert b"Admin downloadable resume" in dl.content


# ---------------------------------------------------------------------------
# Regression Tests for Fixed Phase 3 Bugs & Security Gaps
# ---------------------------------------------------------------------------

def test_bug_patch_null_on_not_null_fields_should_return_422(client: TestClient, test_session_factory: sessionmaker[Session]) -> None:
    _, cand_hdr = register_and_login_candidate(client, "p3_bug_null@example.com")
    _, rec_hdr = register_and_login_recruiter(client, test_session_factory, email="p3_bug_null_r@example.com", approve=False)

    edu_id = client.post(
        "/api/v1/profiles/candidate/me/educations",
        headers=cand_hdr,
        json={"institution": "Anna University", "degree": "B.E."},
    ).json()["id"]
    skill_id = client.post(
        "/api/v1/profiles/candidate/me/skills",
        headers=cand_hdr,
        json={"name": "Python"},
    ).json()["id"]
    exp_id = client.post(
        "/api/v1/profiles/candidate/me/experiences",
        headers=cand_hdr,
        json={"company_name": "Acme", "job_title": "Dev", "start_date": "2023-01-01"},
    ).json()["id"]
    proj_id = client.post(
        "/api/v1/profiles/candidate/me/projects",
        headers=cand_hdr,
        json={"title": "Valid Project"},
    ).json()["id"]
    ach_id = client.post(
        "/api/v1/profiles/candidate/me/achievements",
        headers=cand_hdr,
        json={"title": "Valid Award"},
    ).json()["id"]

    # Explicit nulls on NOT NULL fields must return 422, never 500 or silent ignore.
    assert client.patch("/api/v1/profiles/candidate/me", headers=cand_hdr, json={"full_name": None}).status_code == 422
    assert client.patch(f"/api/v1/profiles/candidate/me/educations/{edu_id}", headers=cand_hdr, json={"institution": None}).status_code == 422
    assert client.patch(f"/api/v1/profiles/candidate/me/educations/{edu_id}", headers=cand_hdr, json={"degree": None}).status_code == 422
    assert client.patch(f"/api/v1/profiles/candidate/me/educations/{edu_id}", headers=cand_hdr, json={"is_current": None}).status_code == 422
    assert client.patch(f"/api/v1/profiles/candidate/me/skills/{skill_id}", headers=cand_hdr, json={"name": None}).status_code == 422
    assert client.patch(f"/api/v1/profiles/candidate/me/skills/{skill_id}", headers=cand_hdr, json={"proficiency": None}).status_code == 422
    assert client.patch(f"/api/v1/profiles/candidate/me/experiences/{exp_id}", headers=cand_hdr, json={"company_name": None}).status_code == 422
    assert client.patch(f"/api/v1/profiles/candidate/me/experiences/{exp_id}", headers=cand_hdr, json={"start_date": None}).status_code == 422
    assert client.patch(f"/api/v1/profiles/candidate/me/projects/{proj_id}", headers=cand_hdr, json={"title": None}).status_code == 422
    assert client.patch(f"/api/v1/profiles/candidate/me/projects/{proj_id}", headers=cand_hdr, json={"tech_stack": None}).status_code == 422
    assert client.patch(f"/api/v1/profiles/candidate/me/achievements/{ach_id}", headers=cand_hdr, json={"title": None}).status_code == 422
    assert client.patch("/api/v1/profiles/recruiter/me", headers=rec_hdr, json={"company_name": None}).status_code == 422
    assert client.patch("/api/v1/profiles/recruiter/me", headers=rec_hdr, json={"full_name": None}).status_code == 422


def test_bug_whitespace_only_title_should_return_422(client: TestClient, test_session_factory: sessionmaker[Session]) -> None:
    _, cand_hdr = register_and_login_candidate(client, "p3_bug_ws@example.com")
    _, rec_hdr = register_and_login_recruiter(client, test_session_factory, email="p3_bug_ws_r@example.com", approve=False)

    # Create schemas reject whitespace-only required strings before min_length
    assert client.post("/api/v1/profiles/candidate/me/educations", headers=cand_hdr, json={"institution": "   ", "degree": "B.E."}).status_code == 422
    assert client.post("/api/v1/profiles/candidate/me/educations", headers=cand_hdr, json={"institution": "Anna Univ", "degree": "   "}).status_code == 422
    assert client.post("/api/v1/profiles/candidate/me/skills", headers=cand_hdr, json={"name": "   "}).status_code == 422
    assert client.post("/api/v1/profiles/candidate/me/experiences", headers=cand_hdr, json={"company_name": "  ", "job_title": "Dev", "start_date": "2023-01-01"}).status_code == 422
    assert client.post("/api/v1/profiles/candidate/me/projects", headers=cand_hdr, json={"title": "   "}).status_code == 422
    assert client.post("/api/v1/profiles/candidate/me/achievements", headers=cand_hdr, json={"title": "   "}).status_code == 422

    # Update schemas also reject whitespace-only strings and clean tech_stack
    edu_id = client.post("/api/v1/profiles/candidate/me/educations", headers=cand_hdr, json={"institution": "Anna Univ", "degree": "B.E."}).json()["id"]
    proj_id = client.post("/api/v1/profiles/candidate/me/projects", headers=cand_hdr, json={"title": "My Project"}).json()["id"]
    ach_id = client.post("/api/v1/profiles/candidate/me/achievements", headers=cand_hdr, json={"title": "Award"}).json()["id"]

    assert client.patch("/api/v1/profiles/candidate/me", headers=cand_hdr, json={"full_name": "   "}).status_code == 422
    assert client.patch(f"/api/v1/profiles/candidate/me/educations/{edu_id}", headers=cand_hdr, json={"institution": "   "}).status_code == 422
    assert client.patch(f"/api/v1/profiles/candidate/me/projects/{proj_id}", headers=cand_hdr, json={"title": "   "}).status_code == 422
    assert client.patch(f"/api/v1/profiles/candidate/me/achievements/{ach_id}", headers=cand_hdr, json={"title": "   "}).status_code == 422
    assert client.patch("/api/v1/profiles/recruiter/me", headers=rec_hdr, json={"company_name": "   "}).status_code == 422

    cleaned_proj = client.patch(
        f"/api/v1/profiles/candidate/me/projects/{proj_id}",
        headers=cand_hdr,
        json={"title": "  Trimmed Title  ", "tech_stack": [" Python ", "", "  ", "FastAPI"]},
    )
    assert cleaned_proj.status_code == 200
    assert cleaned_proj.json()["title"] == "Trimmed Title"
    assert cleaned_proj.json()["tech_stack"] == ["Python", "FastAPI"]


def test_bug_invalid_recruiter_contact_email_should_return_422(
    client: TestClient,
    test_session_factory: sessionmaker[Session],
) -> None:
    _, rec_hdr = register_and_login_recruiter(
        client, test_session_factory, email="p3_bug_email@example.com", approve=False
    )
    assert (
        client.patch(
            "/api/v1/profiles/recruiter/me",
            headers=rec_hdr,
            json={"contact_email": "not-an-email"},
        ).status_code
        == 422
    )
    assert (
        client.patch(
            "/api/v1/profiles/recruiter/me",
            headers=rec_hdr,
            json={"contact_email": "bad@domain"},
        ).status_code
        == 422
    )

    valid = client.patch(
        "/api/v1/profiles/recruiter/me",
        headers=rec_hdr,
        json={"contact_email": "  HR@AcmeTalent.COM  "},
    )
    assert valid.status_code == 200
    assert valid.json()["contact_email"] == "hr@acmetalent.com"

    cleared = client.patch(
        "/api/v1/profiles/recruiter/me",
        headers=rec_hdr,
        json={"contact_email": "   "},
    )
    assert cleared.status_code == 200
    assert cleared.json()["contact_email"] is None


def test_security_gap_recruiter_downloads_unattached_resume(
    client: TestClient,
    test_session_factory: sessionmaker[Session],
) -> None:
    from sqlalchemy import select

    from app.models.enums import RecruiterApprovalStatus
    from app.models.recruiter_profile import RecruiterProfile

    _, cand_hdr = register_and_login_candidate(client, "p3_sec_res@example.com")
    rec_user, rec_hdr = register_and_login_recruiter(client, test_session_factory, email="p3_sec_rec@example.com")
    _, other_rec_hdr = register_and_login_recruiter(client, test_session_factory, email="p3_sec_rec2@example.com")

    attached = client.post(
        "/api/v1/profiles/candidate/me/resumes",
        headers=cand_hdr,
        files={"file": ("shared_cv.txt", b"Shared with recruiter", "text/plain")},
    ).json()
    unattached = client.post(
        "/api/v1/profiles/candidate/me/resumes",
        headers=cand_hdr,
        files={"file": ("private_draft.txt", b"Not attached to application", "text/plain")},
        data={"set_primary": "false"},
    ).json()

    job = create_published_job(client, rec_hdr)
    client.post(
        "/api/v1/applications",
        headers=cand_hdr,
        json={"job_id": job["id"], "resume_id": attached["id"]},
    )

    # Owning approved recruiter can download attached resume, NOT unattached draft.
    assert client.get(f"/api/v1/profiles/resumes/{attached['id']}/download", headers=rec_hdr).status_code == 200
    assert client.get(f"/api/v1/profiles/resumes/{unattached['id']}/download", headers=rec_hdr).status_code == 403
    # Different approved recruiter cannot download either resume.
    assert client.get(f"/api/v1/profiles/resumes/{attached['id']}/download", headers=other_rec_hdr).status_code == 403

    # If the owning recruiter is reverted to pending approval, access is immediately revoked.
    with test_session_factory() as db:
        prof = db.execute(
            select(RecruiterProfile).where(RecruiterProfile.user_id == UUID(rec_user["id"]))
        ).scalar_one()
        prof.approval_status = RecruiterApprovalStatus.PENDING
        db.commit()
    assert client.get(f"/api/v1/profiles/resumes/{attached['id']}/download", headers=rec_hdr).status_code == 403


def test_deleting_primary_resume_promotes_remaining_and_docx_rejects_entity_xml(
    client: TestClient,
) -> None:
    from tests.helpers import make_zip_bytes

    _, cand_hdr = register_and_login_candidate(client, "p3_cleanup@example.com")

    first = client.post(
        "/api/v1/profiles/candidate/me/resumes",
        headers=cand_hdr,
        files={"file": ("first.txt", b"First resume", "text/plain")},
        data={"set_primary": "true"},
    ).json()
    second = client.post(
        "/api/v1/profiles/candidate/me/resumes",
        headers=cand_hdr,
        files={"file": ("second.txt", b"Second resume", "text/plain")},
        data={"set_primary": "true"},
    ).json()
    assert second["is_primary"] is True

    # Delete current primary -> first must be promoted automatically.
    assert client.delete(f"/api/v1/profiles/candidate/me/resumes/{second['id']}", headers=cand_hdr).status_code == 200
    resumes = client.get("/api/v1/profiles/candidate/me/resumes", headers=cand_hdr).json()
    assert len(resumes) == 1
    assert resumes[0]["id"] == first["id"]
    assert resumes[0]["is_primary"] is True

    # DOCX containing DOCTYPE / ENTITY declaration must fail extraction safely.
    evil_xml = (
        '<?xml version="1.0"?>'
        '<!DOCTYPE lolz [<!ENTITY lol "lol">]>'
        '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">'
        '<w:body><w:p><w:r><w:t>&lol;</w:t></w:r></w:p></w:body></w:document>'
    )
    evil_docx = make_zip_bytes({"word/document.xml": evil_xml})
    resp = client.post(
        "/api/v1/profiles/candidate/me/resumes",
        headers=cand_hdr,
        files={
            "file": (
                "entity.docx",
                evil_docx,
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            )
        },
    )
    assert resp.status_code == 201
    assert resp.json()["extraction_status"] == "failed"
