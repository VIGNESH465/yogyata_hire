"""End-to-end tests for the automated AI hiring pipeline."""

from __future__ import annotations

from datetime import timedelta

from app.core.security import hash_password
from app.models.candidate_profile import CandidateProfile, CandidateResume, CandidateSkill
from app.models.enums import (
    AccountStatus,
    EmploymentType,
    ExtractionStatus,
    JobStatus,
    RecruiterApprovalStatus,
    SkillProficiency,
    UserRole,
)
from app.models.job import Job
from app.models.offer import Offer
from app.models.pipeline import InterviewPipeline
from app.models.recruiter_profile import RecruiterProfile
from app.models.user import User
from app.services.pipeline_service import compute_vacancy_cutoff
from app.utils.datetime_utils import utc_now


def _seed_users_and_job(db_session, *, openings_count: int = 5):
    recruiter = User(
        email="recruiter_pipe@example.com",
        full_name="Recruiter One",
        password_hash=hash_password("StrongPass123!"),
        role=UserRole.RECRUITER,
        account_status=AccountStatus.ACTIVE,
    )
    candidate = User(
        email="cand_pipe@example.com",
        full_name="Candidate One",
        password_hash=hash_password("StrongPass123!"),
        role=UserRole.CANDIDATE,
        account_status=AccountStatus.ACTIVE,
    )
    db_session.add_all([recruiter, candidate])
    db_session.flush()

    r_prof = RecruiterProfile(
        user_id=recruiter.id,
        company_name="Acme AI",
        approval_status=RecruiterApprovalStatus.APPROVED,
    )
    c_prof = CandidateProfile(user_id=candidate.id, headline="Python Backend Developer")
    db_session.add_all([r_prof, c_prof])
    db_session.flush()

    for skill in ("Python", "FastAPI", "PostgreSQL", "Docker"):
        db_session.add(
            CandidateSkill(
                candidate_profile_id=c_prof.id,
                name=skill,
                proficiency=SkillProficiency.ADVANCED,
                years_of_experience=3,
            )
        )
    resume = CandidateResume(
        candidate_profile_id=c_prof.id,
        original_filename="resume.txt",
        stored_filename="stored_resume_pipe.txt",
        storage_key="resumes/stored_resume_pipe.txt",
        content_type="text/plain",
        file_size_bytes=200,
        sha256_hash="a" * 64,
        is_primary=True,
        extraction_status=ExtractionStatus.COMPLETED,
        extracted_text="3 years experience with Python, FastAPI, PostgreSQL, Docker, REST API, SQL.",
    )
    db_session.add(resume)

    job = Job(
        recruiter_user_id=recruiter.id,
        recruiter_profile_id=r_prof.id,
        title="Backend Python Engineer",
        description="Build FastAPI backend services backed by PostgreSQL.",
        location="Remote",
        is_remote=True,
        employment_type=EmploymentType.FULL_TIME,
        required_skills=["Python", "FastAPI", "PostgreSQL"],
        experience_min_years=2,
        openings_count=openings_count,
        status=JobStatus.PUBLISHED,
        salary_min=800000,
    )
    db_session.add(job)
    db_session.commit()
    return recruiter, candidate, job, resume


def _login(client, email: str, password: str = "StrongPass123!") -> dict[str, str]:
    resp = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert resp.status_code == 200, resp.text
    token = resp.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_vacancy_cutoff_rules():
    assert compute_vacancy_cutoff(1) == 85.0
    assert compute_vacancy_cutoff(2) == 80.0
    assert compute_vacancy_cutoff(3) == 75.0
    assert compute_vacancy_cutoff(4) == 75.0
    assert compute_vacancy_cutoff(5) == 70.0
    assert compute_vacancy_cutoff(10) == 70.0


def test_full_pipeline_select_and_24h_offer(client, db_session):
    recruiter, candidate, job, resume = _seed_users_and_job(db_session, openings_count=6)
    cand_headers = _login(client, candidate.email)
    rec_headers = _login(client, recruiter.email)

    # Candidate applies
    app_resp = client.post(
        "/api/v1/applications",
        json={"job_id": str(job.id), "resume_id": str(resume.id)},
        headers=cand_headers,
    )
    assert app_resp.status_code == 201, app_resp.text
    app_id = app_resp.json()["id"]

    # Initialize pipeline (35s timer + screening >= 60)
    pipe_resp = client.get(f"/api/v1/pipeline/applications/{app_id}", headers=cand_headers)
    assert pipe_resp.status_code == 200, pipe_resp.text
    pipe_data = pipe_resp.json()
    assert pipe_data["resume_score"] >= 60.0
    assert pipe_data["resume_eligible"] is True
    assert 0 < pipe_data["screening_seconds_remaining"] <= 35
    assert pipe_data["final_cutoff_percentage"] == 70.0

    # Fast-forward screening timer in DB so assessment can start immediately
    row = db_session.query(InterviewPipeline).filter_by(application_id=app_id).first()
    row.screening_ready_at = utc_now() - timedelta(seconds=1)
    db_session.commit()

    # Start assessment (25 mins, answer keys withheld from candidate!)
    start_resp = client.post(
        f"/api/v1/pipeline/applications/{app_id}/assessment/start",
        headers=cand_headers,
    )
    assert start_resp.status_code == 200, start_resp.text
    qs = start_resp.json()["assessment_questions"]
    assert len(qs) >= 5
    assert "correct_answer" not in qs[0]

    # Pull true answer keys from DB directly to simulate a passing candidate (>= 80%)
    db_session.refresh(row)
    answers = [
        {"question_id": q["id"], "selected_answer": q["correct_answer"]}
        for q in row.assessment_questions
    ]
    sub_resp = client.post(
        f"/api/v1/pipeline/applications/{app_id}/assessment/submit",
        json={"answers": answers},
        headers=cand_headers,
    )
    assert sub_resp.status_code == 200, sub_resp.text
    assert sub_resp.json()["assessment_score"] == 100.0
    assert sub_resp.json()["assessment_passed"] is True
    assert sub_resp.json()["stage"] == "debug_ready"

    # Start debugging challenge (50 mins, 85% pass)
    dbg_start = client.post(
        f"/api/v1/pipeline/applications/{app_id}/debug/start",
        headers=cand_headers,
    )
    assert dbg_start.status_code == 200, dbg_start.text
    assert dbg_start.json()["debug_starter_code"]
    assert len(dbg_start.json()["debug_hints"]) >= 1

    # Submit the expected solution from DB -> 100% debug score -> clears vacancy cutoff (70%)
    db_session.refresh(row)
    dbg_sub = client.post(
        f"/api/v1/pipeline/applications/{app_id}/debug/submit",
        json={"code": row.debug_expected_solution},
        headers=cand_headers,
    )
    assert dbg_sub.status_code == 200, dbg_sub.text
    assert dbg_sub.json()["debug_passed"] is True
    assert dbg_sub.json()["final_cleared"] is True
    assert dbg_sub.json()["stage"] == "cleared_waiting_hr"

    # Recruiter views full report (includes answer keys & expected solution for PDF)
    rec_view = client.get(
        f"/api/v1/pipeline/recruiter/applications/{app_id}",
        headers=rec_headers,
    )
    assert rec_view.status_code == 200, rec_view.text
    assert len(rec_view.json()["assessment_questions_full"]) == len(row.assessment_questions)
    assert rec_view.json()["debug_expected_solution"]

    # Recruiter selects candidate -> auto HR message + 24-hour offer created
    dec_resp = client.post(
        f"/api/v1/pipeline/recruiter/applications/{app_id}/decision",
        json={"decision": "select"},
        headers=rec_headers,
    )
    assert dec_resp.status_code == 200, dec_resp.text
    dec_data = dec_resp.json()
    assert dec_data["recruiter_decision"] == "selected"
    assert "24 hours" in dec_data["hr_message"].lower()
    assert dec_data["offer_id"] is not None

    offer = db_session.query(Offer).filter_by(id=dec_data["offer_id"]).first()
    assert offer is not None
    hours_until_expiry = (offer.expires_at - utc_now()).total_seconds() / 3600.0
    assert 23.0 <= hours_until_expiry <= 24.1


def test_tab_switch_violation_ends_test_and_marks_malpractice_fail(client, db_session):
    _, candidate, job, resume = _seed_users_and_job(db_session, openings_count=2)
    cand_headers = _login(client, candidate.email)

    app_id = client.post(
        "/api/v1/applications",
        json={"job_id": str(job.id), "resume_id": str(resume.id)},
        headers=cand_headers,
    ).json()["id"]

    client.get(f"/api/v1/pipeline/applications/{app_id}", headers=cand_headers)
    row = db_session.query(InterviewPipeline).filter_by(application_id=app_id).first()
    row.screening_ready_at = utc_now() - timedelta(seconds=1)
    db_session.commit()

    client.post(
        f"/api/v1/pipeline/applications/{app_id}/assessment/start",
        headers=cand_headers,
    )

    # Strict 1-strike malpractice: first tab switch immediately ends test, marks FAIL (0%), rejects application
    r1 = client.post(
        f"/api/v1/pipeline/applications/{app_id}/tab-switch",
        json={"stage": "assessment"},
        headers=cand_headers,
    )
    data = r1.json()
    assert data["tab_switches"] == 1
    assert data["auto_submitted"] is True
    assert data["pipeline"]["stage"] == "malpractice_rejected"
    assert data["pipeline"]["assessment_score"] == 0.0
    assert data["pipeline"]["assessment_passed"] is False
    assert data["pipeline"]["recruiter_decision"] == "rejected"
    assert "malpractice" in data["pipeline"]["hr_message"].lower()
