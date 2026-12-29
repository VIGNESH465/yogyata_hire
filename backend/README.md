# Yogyata Backend

Centralized **FastAPI + PostgreSQL + SQLAlchemy 2.0** backend for **Yogyata**, an AI-powered recruitment and onboarding platform supporting **Candidate**, **Recruiter**, and **Admin** portals.

> **Scope note:** AI Interview functionality is intentionally excluded from the current scope.

---

## Implemented Modules (Phases 1–13)

| Phase | Module | Router Prefix |
| --- | --- | --- |
| 1 | Foundation, Health Checks, Config, DB, Alembic | `/api/v1/health` |
| 2 | Auth (JWT, Refresh Rotation, Logout), RBAC & Admin Approval | `/api/v1/auth`, `/api/v1/admin` |
| 3 | Candidate & Recruiter Profile Management + Resume Storage | `/api/v1/profiles` |
| 4 | Job Posting Management, Search, Filtering & Pagination | `/api/v1/jobs` |
| 5 | Job Applications & Status History | `/api/v1/applications` |
| 6 | AI Resume Screening (OpenAI-compatible / Gemini / opt-in `rule_based`) | `/api/v1/screening` |
| 7 | Assessment Management (Auto-grade Objective + Manual Grading) | `/api/v1/assessments` |
| 8 | Project Assignments, Safe ZIP Inspection & AI Evaluation | `/api/v1/projects` |
| 9 | Consolidated Review Packet & Hiring Decisions | `/api/v1/hiring` |
| 10 | Employment Offer Lifecycle & History | `/api/v1/offers` |
| 11 | Onboarding Records, Task Tracking & In-App Notifications | `/api/v1/onboarding`, `/api/v1/notifications` |
| 12 | Cross-Module Hardening, Concurrency, Privacy & E2E Integration | All modules |
| 13 | Production Config Fail-Fast, Middleware/Rate Limiter, Parser/Upload/AI URL & Docker Hygiene | Core / Deployment |

---

## Project Structure

```text
backend/
├── app/
│   ├── main.py                      # App factory, CORS, security headers, rate limiter, exception handlers
│   ├── core/
│   │   ├── config.py                # Pydantic v2 Settings (SecretStr for secrets)
│   │   ├── logging_config.py        # Structured logging configuration
│   │   ├── middleware.py            # Security headers, X-Request-ID, sliding-window rate limiter
│   │   └── security.py              # bcrypt hashing & PyJWT helpers
│   ├── database/
│   │   ├── base.py                  # DeclarativeBase, deterministic naming conventions, TimestampMixin
│   │   └── connection.py            # Engine factory, SessionLocal, get_db dependency
│   ├── models/                      # 28 normalized ORM tables exported via __init__.py
│   ├── schemas/                     # Pydantic v2 request/response & pagination schemas
│   ├── services/
│   │   ├── ai/                      # Modular AI layer (providers, project_evaluator)
│   │   ├── storage_service.py       # Safe file storage, MIME/extension/magic-byte validation
│   │   ├── resume_parser.py         # PDF (pypdf), DOCX (defusedxml), and TXT extraction
│   │   └── *_service.py             # Domain services per module
│   ├── api/
│   │   ├── dependencies/auth.py     # Live-DB JWT & role authorization dependencies
│   │   └── v1/
│   │       ├── router.py            # Centralized /api/v1 router aggregator
│   │       └── endpoints/           # Domain route modules
│   ├── scripts/bootstrap_admin.py   # CLI utility for initial admin creation
│   └── utils/
│       ├── archive_safety.py        # Non-executing ZIP traversal/bomb/symlink validator
│       ├── datetime_utils.py        # UTC helpers
│       └── pagination.py            # SQLAlchemy 2.0 pagination helper
├── migrations/versions/             # Incremental Alembic migrations
├── tests/                           # Pytest unit, security, and E2E workflow tests
├── Dockerfile
├── .dockerignore
├── docker-compose.yml
├── .env.example
├── alembic.ini
├── pytest.ini
└── requirements.txt
```

---

## Setup & Installation

From `backend/`:

```powershell
# Windows PowerShell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
```

Generate a strong JWT secret:

```powershell
python -c "import secrets; print(secrets.token_urlsafe(48))"
```

Configure PostgreSQL credentials and `JWT_SECRET_KEY` in `backend/.env`. Never commit `.env`.

### Bootstrap Admin Account

Public admin registration is disallowed. Create an initial admin account via CLI:

```powershell
python -m app.scripts.bootstrap_admin
```

---

## Database Migrations (Alembic)

```powershell
# Check current revision
alembic current

# Apply all migrations (creates Phase 1-2 + Phase 3-11 tables)
alembic upgrade head

# Roll back one migration
alembic downgrade -1

# Preview SQL without executing
alembic upgrade head --sql
```

Current migrations (linear chain, applied in order):
1. `5f231c2cb770` — Phase 1–2 auth and user tables (`users`, `candidate_profiles`, `recruiter_profiles`, `refresh_tokens`)
2. `a1b2c3d4e5f6` — Phases 3–11 extensions and domain tables (24 new tables + profile extensions)
3. `b2c3d4e5f6a7` — Phase 8 hardening (`project_assignments.is_published` backfilling existing rows to `true` and defaulting new rows to `false`, nullable ZIP columns + `ck_project_submissions_source_present`, `project_evaluations.evaluation_source` & `evaluator_user_id`, `'project_submitted'` notification event)
4. `c3d4e5f6a7b8` — Phase 8 DB uniqueness (`uq_project_submissions_candidate_assignment_id`)
5. `d4e5f6a7b8c9` — Phase 10 offer hardening (`uq_offers_active_application_id` partial unique index for `draft`/`sent`/`accepted`, `ck_offers_compensation_positive`, `'offer_withdrawn'` notification event)
6. `e5f6a7b8c9d0` — Phase 11 onboarding & notification hardening (`uq_onboarding_records_application_id`, `'onboarding_completed'` notification event)

---

## Running the Server

```powershell
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

- **Swagger UI:** `http://localhost:8000/docs`
- **ReDoc:** `http://localhost:8000/redoc`
- **OpenAPI JSON:** `http://localhost:8000/openapi.json`
- **API Base URL:** `http://localhost:8000/api/v1`

---

## AI Configuration (Phases 6 & 8)

AI integrations are strictly separated under `app/services/ai/` and configured via environment variables:

| `AI_PROVIDER` | Behavior | Required Credentials |
| --- | --- | --- |
| `disabled` (default) | Returns HTTP `503` honestly with configuration instructions (no fake responses) | None |
| `openai` | Calls OpenAI-compatible `/chat/completions` JSON endpoint | `AI_API_KEY` (optional: `AI_MODEL`, `AI_BASE_URL`) |
| `gemini` | Calls Google Gemini REST API (`generateContent`) | `AI_API_KEY` (optional: `AI_MODEL`, `GEMINI_BASE_URL`) |
| `rule_based` | Opt-in transparent deterministic skill/archive scorer (non-LLM) | None |

All AI outputs are validated with Pydantic v2 schemas before persistence. Candidates are **never** automatically rejected based solely on AI scores.

---

## Running Tests

Tests run against an isolated in-memory SQLite database by default and isolated temporary upload directories:

```powershell
pytest
```

To run against a dedicated PostgreSQL **test** database:

```powershell
$env:TEST_DATABASE_URL="postgresql+psycopg://yogyata_user:password@localhost:5432/yogyata_test"
pytest
```

---

## Docker Deployment

```bash
cp .env.example .env
# Edit .env with strong POSTGRES_PASSWORD and JWT_SECRET_KEY (never commit .env)

# 1. Start PostgreSQL 17 and wait for it to become healthy
docker compose up -d db

# 2. Run database migrations explicitly as a one-shot release step
docker compose --profile migrate run --rm migrate

# 3. Start the API container (API startup does NOT run Alembic migrations)
docker compose up --build -d api
```

### Health Checks (Liveness vs. Readiness)
- **Liveness:** `GET /api/v1/health` — confirms the FastAPI process is alive (does not query PostgreSQL). Used by the Dockerfile `HEALTHCHECK` so a temporary DB outage does not cause restart loops.
- **Readiness:** `GET /api/v1/health/db` — runs `SELECT 1` against PostgreSQL and returns HTTP `200` (`database: "connected"`) or HTTP `503` (`database: "unavailable"`). Configure your load balancer/orchestrator readiness probe against `/api/v1/health/db` so unhealthy replicas stop receiving traffic.
- If `ALLOWED_HOSTS` in production excludes `127.0.0.1`, override the container healthcheck to send your configured `Host` header (or include `127.0.0.1` only if internal localhost probes are intended).

### PostgreSQL 16 → 17 Upgrade & Backup/Restore
`docker-compose.yml` uses `postgres:17-alpine` to match the verified PostgreSQL 17.12 database. **Never mount an existing PostgreSQL 16 data directory directly into PostgreSQL 17.** Before changing major versions:

```bash
# Back up from the existing PostgreSQL 16 instance (example)
docker compose exec -T db pg_dumpall -U "$POSTGRES_USER" > backup_pg16.sql

# Start PostgreSQL 17 with a NEW empty data volume, then restore
docker compose exec -T db psql -U "$POSTGRES_USER" -d postgres < backup_pg16.sql

# Verify row counts and Alembic revision before switching traffic
docker compose --profile migrate run --rm migrate
```

For ongoing backups, schedule encrypted off-host `pg_dump -Fc` / `pg_basebackup` snapshots alongside backups of the uploaded files volume, and periodically test restore drills against an isolated database.

### Production Configuration Checklist
- **Required settings:** `ENVIRONMENT=production`, `DEBUG=false`, `DB_ECHO=false`, `POSTGRES_PASSWORD` (no default fallback in Compose), strong random `JWT_SECRET_KEY` (`python -c "import secrets; print(secrets.token_urlsafe(48))"` — 32+ bytes minimum, 48+ recommended, no placeholders), `JWT_ALGORITHM` in `HS256`/`HS384`/`HS512`.
- **Origins & hosts:** Explicit non-wildcard HTTPS `CORS_ORIGINS` (e.g., `https://app.example.com`), explicit non-wildcard `ALLOWED_HOSTS` (e.g., `api.example.com`).
- **API documentation:** `API_DOCS_ENABLED` defaults to `false` in `staging` and `production` (disabling `/docs`, `/redoc`, and `/openapi.json`); keep disabled in production.
- **Database port:** Remove `ports:` from the `db` service in production so PostgreSQL is reachable only on the private container network.
- **HTTPS & reverse proxy:** Terminate TLS at Nginx, Caddy, or a cloud load balancer and send `X-Forwarded-Proto: https` so HSTS is emitted. Set `TRUSTED_PROXY_IPS` to only the actual proxy IPs/CIDRs (never `*`). Forwarded headers are ignored unless the direct peer matches `TRUSTED_PROXY_IPS`. Keep Uvicorn proxy-header trust aligned (`--proxy-headers --forwarded-allow-ips=<explicit-proxy-cidrs>`, never `*`).
- **Rate limiter & workers:** Keep `--workers 1` while using `InMemoryRateLimitMiddleware`. Replace it with a shared rate limiter (Redis / API gateway) before enabling multiple workers or replicas.
- **Migrations & rollouts:** Always execute `alembic upgrade head` once via the `migrate` release job (`docker compose --profile migrate run --rm migrate`) **before** rolling out new API containers; API containers never modify the schema at startup.
- **AI providers:** Remain `AI_PROVIDER=disabled` by default. External LLM endpoints require HTTPS and block loopback/private/link-local/metadata destinations in `staging` and `production`.
- **Upload storage:** Local volume storage (`storage/uploads`) is single-node only; use encrypted object storage (S3/GCS) with regular backups for horizontal scaling.

---

## Security Controls

- bcrypt password hashing (direct, Python 3.13 compatible) and PyJWT with HS256 & refresh-token SHA-256 hashing/rotation/reuse detection.
- Live PostgreSQL user/status/approval checks on protected endpoints.
- Strict resource ownership checks across profiles, resumes, jobs, applications, assessments, projects, decisions, offers, onboarding, and notifications.
- Answer keys (`correct_answers`, `explanation`) are omitted from candidate assessment schemas.
- Project ZIP submissions are validated by extension, MIME type, magic bytes, path traversal checks, symlink rejection, encryption check, duplicate entries, nested archive signatures, entry/size caps, and streamed actual byte/ratio checks; files are **never extracted to disk or executed**.
- Resume downloads are authorized strictly for the owning candidate, admins, or approved recruiters with an application explicitly linked to that resume (`JobApplication.resume_id`).
- Defensive response headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `Content-Security-Policy`, production HTTPS `Strict-Transport-Security`, and validated `X-Request-ID`) plus configurable per-IP rate limiting with bounded in-memory buckets.

---

## Domain Workflow Rules (Phases 8–12)

- **Phase 8 — Project Submissions & Evaluation:** Projects default to unpublished drafts (`is_published=false`) and must be published before assignment; configuration locks (`409`) once assigned. Candidates submit a single ZIP archive and/or public HTTPS GitHub URL (`/<owner>/<repo>`); repository URLs are validated strictly without server-side fetching. Late and duplicate submissions return `409` (enforced by row lock + `uq_project_submissions_candidate_assignment_id`). Manual and AI evaluations coexist without overwriting; `overall_score` must match `round((sum(score) / sum(max_points)) * 100, 2)` within `±0.01`, and configured criteria cannot be omitted.
- **Phase 9 — Hiring Decisions:** Append-only decisions locked with `SELECT ... FOR UPDATE`. Terminal applications (`withdrawn`, `rejected`, `selected`) block all decisions including `hold` (`409`). `hold` leaves `application.status` unchanged, emits no notification, and is hidden from candidates. `reason` and `internal_notes` are strictly recruiter/admin-only; `ApplicationStatusHistory.note` records only generic candidate-safe transition messages (Phases 5 & 9).
- **Phase 10 — Offers:** Only `selected` applications can receive offers (checked on create and send). Partial unique index `uq_offers_active_application_id` enforces at most one `draft`/`sent`/`accepted` offer per application while allowing re-offers after `declined`/`expired`/`withdrawn`. `start_date` must not be in the past; `expires_at` must be in the future. Automatic expiry is silent; withdrawing a `sent` offer emits `offer_withdrawn` without exposing recruiter withdrawal notes.
- **Phase 11 — Onboarding & Notifications:** Accepting an offer atomically creates one `OnboardingRecord` (`uq_onboarding_records_offer_id`, `uq_onboarding_records_application_id`). `status` becomes `completed` when all required tasks complete (or all tasks if no required tasks exist). `progress_percentage` reflects all tasks; `required_progress_percentage` reflects required tasks only. `onboarding_completed` fires once per recipient (candidate and recruiter), even after reopening/re-completing. `is_overdue` is computed when `due_date < date.today()` and `status != completed`.
- **Phase 12 — Cross-Module Hardening:** Phase 5 `withdraw_application`/`update_application_status` and Admin `review_recruiter_account` use `with_for_update()` + `populate_existing=True`. Admins receive read-only access to job applicant lists, projects, hiring decisions, offers, and onboarding.

### Known Production Limitations
- **Malware scanning:** No antivirus scanner (e.g., ClamAV) is integrated for uploaded resumes or project ZIPs; do not claim malware protection.
- **AI providers:** External LLM providers (`openai`, `gemini`) are disabled by default (`AI_PROVIDER=disabled`) and verified with mocked tests only unless configured with real credentials.
- **Account deletion FK ordering:** Because `project_evaluations` references `project_submissions` (`ON DELETE CASCADE`) and `users` (`ON DELETE SET NULL`), deleting a user directly who both submitted and evaluated rows in the same project requires deleting child rows (`project_evaluations` → `project_submissions`) before `users`.
- **Single-process rate limiter & local storage:** Use Redis/API-gateway rate limiting and S3-compatible object storage when horizontally scaling.
