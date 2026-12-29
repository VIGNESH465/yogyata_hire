"""Phase 8 tests for project assignments, safe ZIP validation, and AI evaluation."""

from __future__ import annotations

import io
import zipfile
from datetime import datetime, timedelta, timezone

from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import Settings, get_settings
from tests.helpers import (
    create_published_job,
    make_zip_bytes,
    register_and_login_candidate,
    register_and_login_recruiter,
)


def _setup_project(client: TestClient, test_session_factory: sessionmaker[Session]):
    _, rec_hdr = register_and_login_recruiter(client, test_session_factory, email="rec_p@example.com")
    _, cand_hdr = register_and_login_candidate(client, "cand_p@example.com")
    job = create_published_job(client, rec_hdr)
    application = client.post("/api/v1/applications", headers=cand_hdr, json={"job_id": job["id"]}).json()

    deadline = (datetime.now(timezone.utc) + timedelta(days=5)).isoformat()
    project = client.post(
        "/api/v1/projects",
        headers=rec_hdr,
        json={
            "job_id": job["id"],
            "title": "Build Task API",
            "description": "Create a small REST API with tests and README.",
            "requirements": "Include endpoints, tests, and clear README.",
            "evaluation_criteria": [
                {"criterion": "API Design", "max_points": 50},
                {"criterion": "Testing & Docs", "max_points": 50},
            ],
            "deadline": deadline,
            "is_published": True,
        },
    ).json()
    ca = client.post(
        f"/api/v1/projects/manage/{project['id']}/assign",
        headers=rec_hdr,
        json={"application_id": application["id"]},
    ).json()
    return rec_hdr, cand_hdr, project, ca


def test_project_zip_security_rejections(
    client: TestClient,
    test_session_factory: sessionmaker[Session],
) -> None:
    _, cand_hdr, _, ca = _setup_project(client, test_session_factory)
    url = f"/api/v1/projects/my-assignments/{ca['id']}/submit"

    # Non-zip extension rejected
    assert (
        client.post(url, headers=cand_hdr, files={"file": ("code.tar.gz", b"fake", "application/gzip")}).status_code
        == 400
    )

    # Bad magic bytes rejected
    assert (
        client.post(url, headers=cand_hdr, files={"file": ("fake.zip", b"notazip!", "application/zip")}).status_code
        == 400
    )

    # Path traversal entry rejected
    traversal_zip = make_zip_bytes({"../../etc/passwd": "root:x:0:0"})
    resp = client.post(url, headers=cand_hdr, files={"file": ("evil.zip", traversal_zip, "application/zip")})
    assert resp.status_code == 400
    assert "unsafe path" in resp.json()["detail"].lower()

    # Absolute path entry rejected
    abs_zip = make_zip_bytes({"/tmp/evil.py": "print('hi')"})
    assert client.post(url, headers=cand_hdr, files={"file": ("abs.zip", abs_zip, "application/zip")}).status_code == 400

    # Symlink entry rejected
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, mode="w") as zf:
        zi = zipfile.ZipInfo("link.txt")
        zi.external_attr = (0o120777 << 16)
        zf.writestr(zi, "/etc/passwd")
    assert client.post(url, headers=cand_hdr, files={"file": ("sym.zip", buf.getvalue(), "application/zip")}).status_code == 400


def test_project_valid_submission_and_ai_evaluation(
    app: FastAPI,
    client: TestClient,
    test_settings: Settings,
    test_session_factory: sessionmaker[Session],
) -> None:
    rec_hdr, cand_hdr, _, ca = _setup_project(client, test_session_factory)
    url = f"/api/v1/projects/my-assignments/{ca['id']}/submit"

    safe_zip = make_zip_bytes(
        {
            "README.md": "# Task API\nSimple REST API design with tests.",
            "requirements.txt": "fastapi\npytest\n",
            "app/main.py": "from fastapi import FastAPI\napp = FastAPI()\n",
            "tests/test_api.py": "def test_ok(): assert True\n",
            ".env": "SHOULD_BE_EXCLUDED=true",
        }
    )
    sub = client.post(
        url,
        headers=cand_hdr,
        files={"file": ("task_api.zip", safe_zip, "application/zip")},
        data={"notes": "All tests pass.", "repo_url": "https://github.com/example/task-api"},
    )
    assert sub.status_code == 201, sub.text
    submission = sub.json()
    assert submission["archive_manifest"]["file_count"] == 5
    assert any(".env" in w for w in submission["archive_manifest"]["warnings"])

    # Unconfigured AI returns 503 honestly
    assert (
        client.post(f"/api/v1/projects/submissions/{submission['id']}/evaluate", headers=rec_hdr).status_code
        == 503
    )

    # Explicit rule_based evaluator succeeds cleanly
    rb_settings = test_settings.model_copy(update={"ai_provider": "rule_based"})
    app.dependency_overrides[get_settings] = lambda: rb_settings

    ev = client.post(f"/api/v1/projects/submissions/{submission['id']}/evaluate", headers=rec_hdr)
    assert ev.status_code == 201, ev.text
    report = ev.json()
    assert report["provider"] == "rule_based"
    assert report["status"] == "completed"
    assert len(report["criteria_scores"]) == 2
    assert report["overall_score"] > 0

    # Both recruiter and owning candidate can inspect evaluation results
    cand_evals = client.get(f"/api/v1/projects/submissions/{submission['id']}/evaluations", headers=cand_hdr)
    rec_evals = client.get(f"/api/v1/projects/submissions/{submission['id']}/evaluations", headers=rec_hdr)
    assert cand_evals.status_code == 200
    assert rec_evals.status_code == 200
    assert len(cand_evals.json()["items"]) == 1
    assert len(rec_evals.json()["items"]) == 1
