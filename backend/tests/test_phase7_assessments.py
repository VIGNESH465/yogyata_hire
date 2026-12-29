"""Comprehensive Phase 7 test suite for Assessment Management hardening."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from uuid import UUID, uuid4

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError as PydanticValidationError
from sqlalchemy import select
from sqlalchemy.orm import Session, sessionmaker

from app.models.assessment import AssessmentAssignment
from app.models.enums import RecruiterApprovalStatus
from app.models.recruiter_profile import RecruiterProfile
from app.schemas.assessment import AssessmentCreate, ManualGradeItem, QuestionCreate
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
    email: str = "p7_admin@yogyata.local",
) -> dict[str, str]:
    with test_session_factory() as db:
        create_admin_user(db, email, "Phase7 Admin", "AdminPassword!123")
    resp = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": "AdminPassword!123"},
    )
    assert resp.status_code == 200
    return auth_headers(resp.json()["access_token"])


def test_assessment_validation_question_crud_and_immutability_after_assign(
    client: TestClient,
    test_session_factory: sessionmaker[Session],
) -> None:
    _, rec_hdr = register_and_login_recruiter(client, test_session_factory, email="p7_q_r@example.com")
    _, cand_hdr = register_and_login_candidate(client, "p7_q_c@example.com")
    job = create_published_job(client, rec_hdr)
    app_id = client.post("/api/v1/applications", headers=cand_hdr, json={"job_id": job["id"]}).json()["id"]

    # Reject NaN / Inf in Pydantic schemas directly
    with pytest.raises(PydanticValidationError):
        AssessmentCreate(job_id=UUID(job["id"]), title="Valid", passing_score=float("nan"))
    with pytest.raises(PydanticValidationError):
        QuestionCreate(question_type="short_answer", prompt="Valid prompt?", points=float("inf"))
    with pytest.raises(PydanticValidationError):
        ManualGradeItem(question_id=uuid4(), points_awarded=float("nan"))

    # Whitespace-only title & past deadline rejected
    assert client.post("/api/v1/assessments", headers=rec_hdr, json={"job_id": job["id"], "title": "   "}).status_code == 422
    past = (datetime.now(timezone.utc) - timedelta(hours=2)).isoformat()
    assert client.post("/api/v1/assessments", headers=rec_hdr, json={"job_id": job["id"], "title": "Old", "deadline": past}).status_code == 422

    # Create draft (unpublished) assessment
    draft = client.post(
        "/api/v1/assessments",
        headers=rec_hdr,
        json={"job_id": job["id"], "title": "  Draft Quiz  ", "is_published": False, "passing_score": 50.0},
    )
    assert draft.status_code == 201
    aid = draft.json()["id"]
    assert draft.json()["title"] == "Draft Quiz"

    # Explicit nulls on PATCH rejected (422)
    assert client.patch(f"/api/v1/assessments/manage/{aid}", headers=rec_hdr, json={"title": None}).status_code == 422
    assert client.patch(f"/api/v1/assessments/manage/{aid}", headers=rec_hdr, json={"passing_score": None}).status_code == 422
    assert client.patch(f"/api/v1/assessments/manage/{aid}", headers=rec_hdr, json={"is_published": None}).status_code == 422
    assert client.patch(f"/api/v1/assessments/manage/{aid}", headers=rec_hdr, json={"title": "   "}).status_code == 422

    # Duplicate options & duplicate correct answers rejected
    assert client.post(
        f"/api/v1/assessments/manage/{aid}/questions",
        headers=rec_hdr,
        json={"question_type": "single_choice", "prompt": "Dup opt?", "options": ["A", "a"], "correct_answers": ["A"]},
    ).status_code == 422
    assert client.post(
        f"/api/v1/assessments/manage/{aid}/questions",
        headers=rec_hdr,
        json={"question_type": "multiple_choice", "prompt": "Dup ans?", "options": ["A", "B"], "correct_answers": ["A", "a"]},
    ).status_code == 422
    assert client.post(
        f"/api/v1/assessments/manage/{aid}/questions",
        headers=rec_hdr,
        json={"question_type": "short_answer", "prompt": "   "},
    ).status_code == 422

    # Add, edit (PATCH), and delete a disposable question while unassigned
    q_disp = client.post(
        f"/api/v1/assessments/manage/{aid}/questions",
        headers=rec_hdr,
        json={"question_type": "true_false", "prompt": "Initial?", "correct_answers": ["true"], "points": 5.0},
    ).json()
    q_upd = client.patch(
        f"/api/v1/assessments/manage/{aid}/questions/{q_disp['id']}",
        headers=rec_hdr,
        json={"prompt": "  Updated?  ", "points": 10.0, "correct_answers": ["false"]},
    )
    assert q_upd.status_code == 200
    assert q_upd.json()["prompt"] == "Updated?"
    assert q_upd.json()["correct_answers"] == ["false"]
    assert q_upd.json()["points"] == 10.0

    # Delete disposable unassigned assessment & question
    q2 = client.post(
        f"/api/v1/assessments/manage/{aid}/questions",
        headers=rec_hdr,
        json={"question_type": "short_answer", "prompt": "Temp Q?", "points": 2.0},
    ).json()
    assert client.delete(f"/api/v1/assessments/manage/{aid}/questions/{q2['id']}", headers=rec_hdr).status_code == 200

    # Cannot assign unpublished assessment (409)
    assert client.post(
        f"/api/v1/assessments/manage/{aid}/assign",
        headers=rec_hdr,
        json={"application_id": app_id},
    ).status_code == 409

    # Delete unassigned assessment works
    tmp_assess = client.post("/api/v1/assessments", headers=rec_hdr, json={"job_id": job["id"], "title": "To Delete"}).json()
    assert client.delete(f"/api/v1/assessments/manage/{tmp_assess['id']}", headers=rec_hdr).status_code == 200

    # Publish & assign -> locks question mutations and assessment deletion (409)
    assert client.patch(f"/api/v1/assessments/manage/{aid}", headers=rec_hdr, json={"is_published": True}).status_code == 200
    assign = client.post(
        f"/api/v1/assessments/manage/{aid}/assign",
        headers=rec_hdr,
        json={"application_id": app_id},
    )
    assert assign.status_code == 201

    assert client.post(
        f"/api/v1/assessments/manage/{aid}/questions",
        headers=rec_hdr,
        json={"question_type": "short_answer", "prompt": "Blocked add"},
    ).status_code == 409
    assert client.patch(
        f"/api/v1/assessments/manage/{aid}/questions/{q_disp['id']}",
        headers=rec_hdr,
        json={"prompt": "Blocked edit"},
    ).status_code == 409
    assert client.delete(
        f"/api/v1/assessments/manage/{aid}/questions/{q_disp['id']}",
        headers=rec_hdr,
    ).status_code == 409
    assert client.delete(f"/api/v1/assessments/manage/{aid}", headers=rec_hdr).status_code == 409


def test_assignment_eligibility_terminal_apps_and_wrong_job(
    client: TestClient,
    test_session_factory: sessionmaker[Session],
) -> None:
    _, rec_hdr = register_and_login_recruiter(client, test_session_factory, email="p7_el_r@example.com")
    _, c1_hdr = register_and_login_candidate(client, "p7_el_c1@example.com")
    _, c2_hdr = register_and_login_candidate(client, "p7_el_c2@example.com")
    _, c3_hdr = register_and_login_candidate(client, "p7_el_c3@example.com")

    job1 = create_published_job(client, rec_hdr, title="Job 1")
    job2 = create_published_job(client, rec_hdr, title="Job 2")

    a_wd = client.post("/api/v1/applications", headers=c1_hdr, json={"job_id": job1["id"]}).json()["id"]
    client.post(f"/api/v1/applications/{a_wd}/withdraw", headers=c1_hdr)

    a_rej = client.post("/api/v1/applications", headers=c2_hdr, json={"job_id": job1["id"]}).json()["id"]
    client.patch(f"/api/v1/applications/{a_rej}/status", headers=rec_hdr, json={"status": "rejected"})

    a_sel = client.post("/api/v1/applications", headers=c3_hdr, json={"job_id": job1["id"]}).json()["id"]
    client.patch(f"/api/v1/applications/{a_sel}/status", headers=rec_hdr, json={"status": "selected"})

    a_wrong_job = client.post("/api/v1/applications", headers=c1_hdr, json={"job_id": job2["id"]}).json()["id"]

    assessment = client.post("/api/v1/assessments", headers=rec_hdr, json={"job_id": job1["id"], "title": "Job 1 Test"}).json()
    aid = assessment["id"]
    # Cannot assign empty assessment (422)
    assert client.post(f"/api/v1/assessments/manage/{aid}/assign", headers=rec_hdr, json={"application_id": a_wrong_job}).status_code == 422

    q_add = client.post(
        f"/api/v1/assessments/manage/{aid}/questions",
        headers=rec_hdr,
        json={"question_type": "true_false", "prompt": "Is this true?", "correct_answers": ["true"]},
    )
    assert q_add.status_code == 201, q_add.text

    assert client.post(f"/api/v1/assessments/manage/{aid}/assign", headers=rec_hdr, json={"application_id": a_wrong_job}).status_code == 422
    assert client.post(f"/api/v1/assessments/manage/{aid}/assign", headers=rec_hdr, json={"application_id": a_wd}).status_code == 409
    assert client.post(f"/api/v1/assessments/manage/{aid}/assign", headers=rec_hdr, json={"application_id": a_rej}).status_code == 409
    assert client.post(f"/api/v1/assessments/manage/{aid}/assign", headers=rec_hdr, json={"application_id": a_sel}).status_code == 409


def test_start_attempt_duration_deadline_and_answer_validation(
    client: TestClient,
    test_session_factory: sessionmaker[Session],
) -> None:
    _, rec_hdr = register_and_login_recruiter(client, test_session_factory, email="p7_tm_r@example.com")
    _, c1_hdr = register_and_login_candidate(client, "p7_tm_c1@example.com")
    _, c2_hdr = register_and_login_candidate(client, "p7_tm_c2@example.com")
    job = create_published_job(client, rec_hdr)
    a1 = client.post("/api/v1/applications", headers=c1_hdr, json={"job_id": job["id"]}).json()["id"]
    a2 = client.post("/api/v1/applications", headers=c2_hdr, json={"job_id": job["id"]}).json()["id"]

    assessment = client.post(
        "/api/v1/assessments",
        headers=rec_hdr,
        json={"job_id": job["id"], "title": "Timed Quiz", "duration_minutes": 10, "passing_score": 60.0},
    ).json()
    aid = assessment["id"]
    q_sc = client.post(
        f"/api/v1/assessments/manage/{aid}/questions",
        headers=rec_hdr,
        json={"question_type": "single_choice", "prompt": "1+1?", "options": ["1", "2", "3"], "correct_answers": ["2"], "points": 5.0},
    ).json()
    q_tf = client.post(
        f"/api/v1/assessments/manage/{aid}/questions",
        headers=rec_hdr,
        json={"question_type": "true_false", "prompt": "Sky blue?", "correct_answers": ["true"], "points": 5.0},
    ).json()

    as1 = client.post(f"/api/v1/assessments/manage/{aid}/assign", headers=rec_hdr, json={"application_id": a1}).json()["id"]
    as2 = client.post(f"/api/v1/assessments/manage/{aid}/assign", headers=rec_hdr, json={"application_id": a2}).json()["id"]

    # Explicit start sets started_at & IN_PROGRESS
    started = client.post(f"/api/v1/assessments/my-assignments/{as1}/start", headers=c1_hdr)
    assert started.status_code == 200
    assert started.json()["status"] == "in_progress"
    assert started.json()["started_at"] is not None

    # Answer format validation errors (422)
    url1 = f"/api/v1/assessments/my-assignments/{as1}/submit"
    assert client.post(url1, headers=c1_hdr, json={"answers": [{"question_id": q_sc["id"], "selected_options": ["2", "3"]}]}).status_code == 422
    assert client.post(url1, headers=c1_hdr, json={"answers": [{"question_id": q_sc["id"], "selected_options": ["999"]}]}).status_code == 422
    assert client.post(url1, headers=c1_hdr, json={"answers": [{"question_id": q_sc["id"], "text_answer": "two"}]}).status_code == 422
    assert client.post(url1, headers=c1_hdr, json={"answers": [{"question_id": q_tf["id"], "selected_options": ["maybe"]}]}).status_code == 422
    assert client.post(url1, headers=c1_hdr, json={"answers": [{"question_id": str(uuid4()), "selected_options": ["2"]}]}).status_code == 422
    assert client.post(url1, headers=c1_hdr, json={"answers": [{"question_id": q_sc["id"], "selected_options": ["2"]}, {"question_id": q_sc["id"], "selected_options": ["2"]}]}).status_code == 422

    # Unanswered question scores 0; pure objective auto-grades immediately (50% < 60% -> failed)
    sub1 = client.post(url1, headers=c1_hdr, json={"answers": [{"question_id": q_sc["id"], "selected_options": ["2"]}]})
    assert sub1.status_code == 200
    assert sub1.json()["status"] == "evaluated"
    assert sub1.json()["total_score"] == 5.0
    assert sub1.json()["max_score"] == 10.0
    assert sub1.json()["percentage"] == 50.0
    assert sub1.json()["passed"] is False

    # Backdate started_at beyond duration_minutes -> submission rejected and marked EXPIRED
    client.post(f"/api/v1/assessments/my-assignments/{as2}/start", headers=c2_hdr)
    with test_session_factory() as db:
        row = db.execute(select(AssessmentAssignment).where(AssessmentAssignment.id == UUID(as2))).scalar_one()
        row.started_at = datetime.now(timezone.utc) - timedelta(minutes=15)
        db.commit()

    late_sub = client.post(
        f"/api/v1/assessments/my-assignments/{as2}/submit",
        headers=c2_hdr,
        json={"answers": [{"question_id": q_sc["id"], "selected_options": ["2"]}]},
    )
    assert late_sub.status_code == 422
    assert "duration" in late_sub.json()["detail"].lower()
    assert client.get(f"/api/v1/assessments/my-assignments/{as2}", headers=c2_hdr).json()["status"] == "expired"
    # Second submit after EXPIRED returns 409
    assert client.post(
        f"/api/v1/assessments/my-assignments/{as2}/submit",
        headers=c2_hdr,
        json={"answers": [{"question_id": q_sc["id"], "selected_options": ["2"]}]},
    ).status_code == 409


def test_objective_score_protection_pagination_notifications_and_rbac(
    client: TestClient,
    test_session_factory: sessionmaker[Session],
) -> None:
    rec1_user, rec1_hdr = register_and_login_recruiter(client, test_session_factory, email="p7_rb_r1@example.com")
    _, rec2_hdr = register_and_login_recruiter(client, test_session_factory, email="p7_rb_r2@example.com")
    _, pending_hdr = register_and_login_recruiter(client, test_session_factory, email="p7_rb_p@example.com", approve=False)
    _, cand_hdr = register_and_login_candidate(client, "p7_rb_c@example.com")
    admin_hdr = _admin_headers(client, test_session_factory)

    job = create_published_job(client, rec1_hdr)
    app_id = client.post("/api/v1/applications", headers=cand_hdr, json={"job_id": job["id"]}).json()["id"]
    a = client.post("/api/v1/assessments", headers=rec1_hdr, json={"job_id": job["id"], "title": "Mixed Test"}).json()
    aid = a["id"]
    q_obj = client.post(
        f"/api/v1/assessments/manage/{aid}/questions",
        headers=rec1_hdr,
        json={"question_type": "true_false", "prompt": "True?", "correct_answers": ["true"], "points": 4.0},
    ).json()
    q_sub = client.post(
        f"/api/v1/assessments/manage/{aid}/questions",
        headers=rec1_hdr,
        json={"question_type": "short_answer", "prompt": "Explain REST.", "points": 6.0},
    ).json()

    as_id = client.post(f"/api/v1/assessments/manage/{aid}/assign", headers=rec1_hdr, json={"application_id": app_id}).json()["id"]

    # Notifications emitted for assignment
    c_notifs = client.get("/api/v1/notifications", headers=cand_hdr).json()["items"]
    assert any(n["event_type"] == "assessment_assigned" for n in c_notifs)

    # short_answer rejects selected_options
    assert client.post(
        f"/api/v1/assessments/my-assignments/{as_id}/submit",
        headers=cand_hdr,
        json={"answers": [{"question_id": q_sub["id"], "selected_options": ["foo"]}]},
    ).status_code == 422

    # Valid submit (auto_score=4, short_answer pending manual)
    client.post(
        f"/api/v1/assessments/my-assignments/{as_id}/submit",
        headers=cand_hdr,
        json={"answers": [{"question_id": q_obj["id"], "selected_options": ["true"]}, {"question_id": q_sub["id"], "text_answer": "Representational State Transfer."}]},
    )

    # Manual grading CANNOT overwrite objective question (409)
    assert client.patch(
        f"/api/v1/assessments/assignments/{as_id}/grade",
        headers=rec1_hdr,
        json={"grades": [{"question_id": q_obj["id"], "points_awarded": 0.0}]},
    ).status_code == 409
    # Cannot exceed question max points (422)
    assert client.patch(
        f"/api/v1/assessments/assignments/{as_id}/grade",
        headers=rec1_hdr,
        json={"grades": [{"question_id": q_sub["id"], "points_awarded": 10.0}]},
    ).status_code == 422

    # Valid manual grading keeps auto_score intact
    graded = client.patch(
        f"/api/v1/assessments/assignments/{as_id}/grade",
        headers=rec1_hdr,
        json={"grades": [{"question_id": q_sub["id"], "points_awarded": 5.0, "is_correct": True}]},
    )
    assert graded.status_code == 200
    assert graded.json()["auto_score"] == 4.0
    assert graded.json()["manual_score"] == 5.0
    assert graded.json()["total_score"] == 9.0

    # New recruiter single-assignment detail + pagination & filtering
    assert client.get(f"/api/v1/assessments/assignments/{as_id}", headers=rec1_hdr).status_code == 200
    assert client.get("/api/v1/assessments/manage", params={"is_published": True, "page": 1, "page_size": 10}, headers=rec1_hdr).json()["total"] == 1
    assert client.get(f"/api/v1/assessments/manage/{aid}/results", params={"status": "evaluated"}, headers=rec1_hdr).json()["total"] == 1
    assert client.get("/api/v1/assessments/my-assignments", params={"status": "evaluated"}, headers=cand_hdr).json()["total"] == 1

    # RBAC & ownership
    for hdr in (rec2_hdr, pending_hdr, cand_hdr, admin_hdr):
        assert client.get(f"/api/v1/assessments/assignments/{as_id}", headers=hdr).status_code == 403
        assert client.get(f"/api/v1/assessments/manage/{aid}", headers=hdr).status_code == 403
        assert client.delete(f"/api/v1/assessments/manage/{aid}", headers=hdr).status_code == 403
    for hdr in (rec1_hdr, rec2_hdr, pending_hdr, admin_hdr):
        assert client.post(f"/api/v1/assessments/my-assignments/{as_id}/start", headers=hdr).status_code == 403
        assert client.get("/api/v1/assessments/my-assignments", headers=hdr).status_code == 403

    # Reverted-to-pending recruiter immediately blocked
    with test_session_factory() as db:
        prof = db.execute(select(RecruiterProfile).where(RecruiterProfile.user_id == UUID(rec1_user["id"]))).scalar_one()
        prof.approval_status = RecruiterApprovalStatus.PENDING
        db.commit()
    assert client.get(f"/api/v1/assessments/assignments/{as_id}", headers=rec1_hdr).status_code == 403
    assert client.get(f"/api/v1/assessments/manage/{aid}", headers=rec1_hdr).status_code == 403
