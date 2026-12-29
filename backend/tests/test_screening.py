"""Phase 6 tests for AI resume screening (unconfigured, mocked LLM, errors, and rule-based)."""

from __future__ import annotations

import json
from unittest.mock import patch

import httpx
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session, sessionmaker

from pydantic import SecretStr

from app.core.config import Settings, get_settings
from tests.helpers import (
    create_published_job,
    register_and_login_candidate,
    register_and_login_recruiter,
)


def _setup_application(client: TestClient, test_session_factory: sessionmaker[Session]):
    _, rec_hdr = register_and_login_recruiter(client, test_session_factory, email="rec_s@example.com")
    _, cand_hdr = register_and_login_candidate(client, "cand_s@example.com")

    # Add resume & skills/experience
    client.post(
        "/api/v1/profiles/candidate/me/skills",
        headers=cand_hdr,
        json={"name": "Python", "proficiency": "expert"},
    )
    client.post(
        "/api/v1/profiles/candidate/me/skills",
        headers=cand_hdr,
        json={"name": "FastAPI", "proficiency": "advanced"},
    )
    client.post(
        "/api/v1/profiles/candidate/me/experiences",
        headers=cand_hdr,
        json={"company_name": "WebCo", "job_title": "Backend Dev", "start_date": "2022-01-01", "is_current": True},
    )
    client.post(
        "/api/v1/profiles/candidate/me/educations",
        headers=cand_hdr,
        json={"institution": "Anna Univ", "degree": "Bachelor of Computer Science"},
    )
    resume = client.post(
        "/api/v1/profiles/candidate/me/resumes",
        headers=cand_hdr,
        files={"file": ("resume.txt", b"Python FastAPI Docker 4 years experience", "text/plain")},
    ).json()

    job = create_published_job(client, rec_hdr)
    app = client.post(
        "/api/v1/applications",
        headers=cand_hdr,
        json={"job_id": job["id"], "resume_id": resume["id"]},
    ).json()
    return rec_hdr, cand_hdr, job, app


def test_screening_fails_honestly_when_ai_unconfigured(
    client: TestClient,
    test_session_factory: sessionmaker[Session],
) -> None:
    rec_hdr, _, _, app = _setup_application(client, test_session_factory)

    status_resp = client.get("/api/v1/screening/status", headers=rec_hdr)
    assert status_resp.status_code == 200
    assert status_resp.json()["configured"] is False
    assert status_resp.json()["provider"] == "disabled"

    run_resp = client.post(f"/api/v1/screening/applications/{app['id']}/run", headers=rec_hdr)
    assert run_resp.status_code == 503
    assert "AI_PROVIDER" in run_resp.json()["detail"]


def test_screening_rule_based_is_transparent_and_never_auto_rejects(
    app: FastAPI,
    client: TestClient,
    test_settings: Settings,
    test_session_factory: sessionmaker[Session],
) -> None:
    rb_settings = test_settings.model_copy(update={"ai_provider": "rule_based"})
    app.dependency_overrides[get_settings] = lambda: rb_settings

    rec_hdr, cand_hdr, job, application = _setup_application(client, test_session_factory)

    # Candidate cannot trigger screening
    assert (
        client.post(f"/api/v1/screening/applications/{application['id']}/run", headers=cand_hdr).status_code
        == 403
    )

    resp = client.post(
        f"/api/v1/screening/applications/{application['id']}/run",
        headers=rec_hdr,
    )
    assert resp.status_code == 201, resp.text
    report = resp.json()
    assert report["provider"] == "rule_based"
    assert report["status"] == "completed"
    assert "Python" in report["matching_skills"]
    assert "FastAPI" in report["matching_skills"]
    assert "Docker" in report["matching_skills"]
    assert "PostgreSQL" in report["missing_skills"]
    assert 0 <= report["overall_score"] <= 100
    assert "human recruiter review" in report["recommendation_summary"].lower()

    # Application MUST remain 'applied' (no automatic rejection/status change)
    app_after = client.get(f"/api/v1/applications/{application['id']}", headers=rec_hdr).json()
    assert app_after["status"] == "applied"

    # History endpoints work (paginated)
    app_hist = client.get(f"/api/v1/screening/applications/{application['id']}", headers=rec_hdr).json()
    job_hist = client.get(f"/api/v1/screening/jobs/{job['id']}", headers=rec_hdr).json()
    assert app_hist["total"] == 1 and len(app_hist["items"]) == 1
    assert job_hist["total"] == 1 and len(job_hist["items"]) == 1


def test_screening_openai_mocked_and_error_handling(
    app: FastAPI,
    client: TestClient,
    test_settings: Settings,
    test_session_factory: sessionmaker[Session],
) -> None:
    llm_settings = test_settings.model_copy(
        update={
            "ai_provider": "openai",
            "ai_api_key": SecretStr("sk-test-fake-key"),
            "ai_model": "gpt-test",
        }
    )
    app.dependency_overrides[get_settings] = lambda: llm_settings
    rec_hdr, _, _, application = _setup_application(client, test_session_factory)

    valid_payload = {
        "overall_score": 84.5,
        "skills_score": 80.0,
        "experience_score": 90.0,
        "education_score": 85.0,
        "matching_skills": ["Python", "FastAPI"],
        "missing_skills": ["PostgreSQL"],
        "extracted_data": {
            "skills": ["Python", "FastAPI"],
            "education": ["B.Sc CS"],
            "experience_summary": ["Backend Dev"],
            "estimated_years_experience": 4.0,
            "qualifications": [],
            "summary": "Solid Python backend engineer.",
        },
        "score_breakdown": {"notes": "Strong match"},
        "recommendation_summary": "Recommend recruiter review for shortlist.",
    }

    mock_response = httpx.Response(
        200,
        json={"choices": [{"message": {"content": json.dumps(valid_payload)}}]},
        request=httpx.Request("POST", "https://api.openai.com/v1/chat/completions"),
    )

    with patch("app.services.ai.providers.httpx.Client") as mock_cls:
        mock_cls.return_value.__enter__.return_value.post.return_value = mock_response
        ok = client.post(f"/api/v1/screening/applications/{application['id']}/run", headers=rec_hdr)
    assert ok.status_code == 201, ok.text
    assert ok.json()["provider"] == "openai"
    assert ok.json()["overall_score"] == 84.5

    # Malformed AI output -> 502 and failed record stored
    bad_response = httpx.Response(
        200,
        json={"choices": [{"message": {"content": "not json at all"}}]},
        request=httpx.Request("POST", "https://api.openai.com/v1/chat/completions"),
    )
    with patch("app.services.ai.providers.httpx.Client") as mock_cls:
        mock_cls.return_value.__enter__.return_value.post.return_value = bad_response
        bad = client.post(f"/api/v1/screening/applications/{application['id']}/run", headers=rec_hdr)
    assert bad.status_code == 502

    # Timeout -> 503
    with patch("app.services.ai.providers.httpx.Client") as mock_cls:
        mock_cls.return_value.__enter__.return_value.post.side_effect = httpx.TimeoutException("timeout")
        to = client.post(f"/api/v1/screening/applications/{application['id']}/run", headers=rec_hdr)
    assert to.status_code == 503

    history = client.get(f"/api/v1/screening/applications/{application['id']}", headers=rec_hdr).json()
    assert history["total"] == 3
    statuses = [h["status"] for h in history["items"]]
    assert statuses.count("completed") == 1
    assert statuses.count("failed") == 2
