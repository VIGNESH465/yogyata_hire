# Yogyata — AI-Powered Recruitment & Onboarding Platform

Yogyata is an integrated full-stack MVP built with **React 18 + TypeScript + Vite** and **FastAPI + PostgreSQL 17 + SQLAlchemy 2.0 + Alembic**, supporting **Candidate**, **Recruiter**, and **Admin** portals.

## Features

- **Authentication & RBAC:** Direct bcrypt password hashing (Python 3.13 compatible), JWT access/refresh tokens with SHA-256 hashing, rotation, and reuse detection, live-DB role/status/approval checks (`candidate`, `recruiter`, `admin`), authenticated password change (`/api/v1/auth/change-password`), and CLI admin bootstrap (`python -m app.scripts.bootstrap_admin`). External email delivery is intentionally disabled for the MVP (`email_outbox` is retained for future integration); password reset via email is unavailable.
- **Admin Portal (`/admin/*`):** Platform metrics dashboard, recruiter approval/rejection queue (with review notes & in-app notifications), user listing with suspend/activate controls, and read-only oversight of job applicants, projects, hiring decisions, offers, and onboarding.
- **Candidate Portal (`/candidate/*`):** Profile & structured portfolio CRUD, validated resume uploads/downloads (PDF/DOCX/TXT), job browsing & applications, status history, candidate-safe AI resume screening feedback, quiz assessments, project ZIP/repo-URL submissions, evaluation reports, AI interviews, automated AI hiring pipeline stages, offers (with local PDF export via `jsPDF`), onboarding task tracking, and in-app notifications.
- **Recruiter Portal (`/recruiter/*`):** Dashboard metrics, company profile & approval status, job management (`draft`, `published`, `closed`, `archived`), applicant pipeline & consolidated review packets, candidate comparison, AI resume screening, automated AI hiring pipeline management, quiz assessments, take-home project evaluation (AI + manual), AI interview assignment/review, append-only hiring decisions, offer draft/send/withdraw workflow, onboarding task management, and in-app notifications.
- **AI Integrations:** Configurable OpenAI-compatible (`openai`), Google Gemini (`gemini`), opt-in deterministic `rule_based` screening/project evaluation, or `disabled` (default; returns HTTP `503` honestly with no fake responses). AI outputs are validated with Pydantic v2 before persistence, and candidates are never auto-rejected solely on AI scores. AI Interviews strictly require an LLM provider (`openai` or `gemini`) and return HTTP `503` when unconfigured.

## Tech Stack

- **Frontend:** React 18, TypeScript, Vite 6, Tailwind CSS, React Router 7, React Hook Form, Zod 4, `@hookform/resolvers` 7, `jsPDF` 4, Framer Motion, Lucide React
- **Backend:** Python 3.13, FastAPI, PostgreSQL 17, SQLAlchemy 2.0, Alembic, Pydantic v2, PyJWT, bcrypt, pypdf, defusedxml, httpx

## Architecture

```text
yogyata_hire/
├── backend/
│   ├── app/
│   │   ├── main.py             # App factory, CORS, security headers, rate limiter, exception handlers
│   │   ├── api/
│   │   │   ├── dependencies/   # Live-DB JWT & role authorization dependencies
│   │   │   └── v1/endpoints/   # 15 FastAPI routers (/api/v1/*)
│   │   ├── core/               # config, security, middleware, logging
│   │   ├── database/           # SQLAlchemy base, engine & session dependency
│   │   ├── models/             # 32 ORM tables (incl. AI interviews, pipeline & email_outbox)
│   │   ├── schemas/            # Pydantic v2 contracts
│   │   ├── scripts/            # bootstrap_admin, email_worker
│   │   ├── services/           # domain services, parser, storage & services/ai/ providers
│   │   └── utils/              # archive/url safety, pagination, datetime
│   ├── migrations/versions/    # 9 forward-only Alembic migrations
│   ├── tests/                  # Pytest unit, security & integration suite
│   ├── Dockerfile
│   ├── docker-compose.yml
│   └── requirements.txt
└── frontend/
    ├── src/
    │   ├── components/         # Shared UI, navigation, settings
    │   ├── context/            # Real JWT AuthContext & ToastContext
    │   ├── layouts/            # Public, Auth, Dashboard layouts
    │   ├── pages/              # public, auth, admin, candidate, recruiter
    │   ├── routes/             # AppRoutes & ProtectedRoute
    │   ├── services/           # Fetch API client & domain service modules
    │   └── types/              # Backend-aligned TypeScript contracts
    ├── tests/                  # Frontend smoke tests (mvp.test.mjs)
    └── vercel.json             # SPA route fallback configuration
```

## API Modules (`/api/v1/*`)

| Module | Prefix | Purpose |
| --- | --- | --- |
| Health | `/api/v1/health` | Liveness (`/health`) and DB readiness (`/health/db`) probes |
| Auth | `/api/v1/auth` | Registration, login, refresh rotation, logout, password change |
| Admin | `/api/v1/admin` | Metrics, recruiter approval/rejection, user suspend/activate |
| Profiles | `/api/v1/profiles` | Candidate/recruiter profiles, portfolio & resume storage |
| Jobs | `/api/v1/jobs` | Job posting CRUD, search, filtering & pagination |
| Applications | `/api/v1/applications` | Job applications & status history |
| Screening | `/api/v1/screening` | AI resume screening (`openai` / `gemini` / `rule_based`) |
| Pipeline | `/api/v1/pipeline` | Automated AI hiring pipeline (ATS check, screening gate, assessment, debug challenge, HR handoff) |
| Assessments | `/api/v1/assessments` | Quiz creation, auto-grading & manual grading |
| Projects | `/api/v1/projects` | Project assignments, safe ZIP/repo-URL submission & AI/manual evaluation |
| Interviews | `/api/v1/interviews` | AI interview assignment, question generation & review |
| Hiring | `/api/v1/hiring` | Consolidated review packet & append-only hiring decisions |
| Offers | `/api/v1/offers` | Employment offer draft/send/accept/decline/withdraw lifecycle |
| Onboarding | `/api/v1/onboarding` | Onboarding records & task progress tracking |
| Notifications | `/api/v1/notifications` | In-app notifications |

## Environment Variables

### Backend (`backend/.env` — copy from `backend/.env.example`)
- **App:** `APP_NAME`, `APP_VERSION`, `APP_DESCRIPTION`, `ENVIRONMENT`, `DEBUG`, `API_V1_PREFIX`, `API_DOCS_ENABLED`
- **Network/CORS:** `CORS_ORIGINS`, `ALLOWED_HOSTS`, `TRUSTED_PROXY_IPS`
- **Database:** `POSTGRES_HOST`, `POSTGRES_PORT`, `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD` (or `DATABASE_URL`), `DB_ECHO`, `DB_POOL_SIZE`, `DB_MAX_OVERFLOW`, `DB_POOL_PRE_PING`
- **Security/JWT:** `JWT_SECRET_KEY`, `JWT_ALGORITHM` (`HS256`/`HS384`/`HS512`), `ACCESS_TOKEN_EXPIRE_MINUTES`, `REFRESH_TOKEN_EXPIRE_DAYS`
- **Uploads:** `UPLOAD_DIR`, `MAX_RESUME_SIZE_MB`, `MAX_PROJECT_ZIP_SIZE_MB`, `MAX_ARCHIVE_ENTRIES`, `MAX_ARCHIVE_UNCOMPRESSED_MB`, `MAX_ARCHIVE_SINGLE_FILE_MB`, `MAX_ARCHIVE_COMPRESSION_RATIO`
- **AI:** `AI_PROVIDER` (`disabled`, `openai`, `gemini`, or `rule_based`), `AI_API_KEY`, `AI_MODEL`, `AI_BASE_URL`, `GEMINI_BASE_URL`, `AI_TIMEOUT_SECONDS`, `AI_MAX_OUTPUT_TOKENS`
- **Rate Limiting:** `RATE_LIMIT_ENABLED`, `RATE_LIMIT_AUTH_PER_MINUTE`, `RATE_LIMIT_API_PER_MINUTE`
- **Email:** `EMAIL_NOTIFICATIONS_ENABLED=false` (kept disabled for MVP), `FRONTEND_BASE_URL`
- **Testing (optional):** `TEST_DATABASE_URL` (leave unset for isolated in-memory SQLite)

### Frontend (`frontend/.env` — copy from `frontend/.env.example`)
- `VITE_API_BASE_URL` (default: `http://localhost:8000/api/v1`)

> Never commit `.env` files, API keys, passwords, or JWT secrets.

## Local Setup

### 1. Backend
```powershell
cd yogyata_hire/backend
python -m venv ../.venv
../.venv/Scripts/Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env

# Generate a strong JWT_SECRET_KEY (paste into backend/.env)
python -c "import secrets; print(secrets.token_urlsafe(48))"

# Edit .env with PostgreSQL credentials, JWT_SECRET_KEY, and optional AI_PROVIDER/AI_API_KEY
alembic current
alembic upgrade head
python -m app.scripts.bootstrap_admin
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

When `API_DOCS_ENABLED=true` (development/test default):
- **Swagger UI:** `http://localhost:8000/docs`
- **ReDoc:** `http://localhost:8000/redoc`
- **OpenAPI JSON:** `http://localhost:8000/openapi.json`

### 2. Frontend
```powershell
cd yogyata_hire/frontend
Copy-Item .env.example .env
npm install
npm run dev
```

## Database Migrations (Alembic)

```powershell
alembic current              # Check current revision
alembic upgrade head         # Apply all migrations
alembic downgrade -1         # Roll back one migration
alembic upgrade head --sql   # Preview SQL without executing
```

Current linear migration chain (9 revisions):
1. `5f231c2cb770` — Auth & user tables (`users`, `candidate_profiles`, `recruiter_profiles`, `refresh_tokens`)
2. `a1b2c3d4e5f6` — Phases 3–11 domain tables and profile extensions
3. `b2c3d4e5f6a7` — Phase 8 project hardening (`is_published`, nullable ZIP columns, evaluation source)
4. `c3d4e5f6a7b8` — Unique project submission per candidate/assignment
5. `d4e5f6a7b8c9` — Phase 10 offer hardening (partial unique active offer index, positive compensation check)
6. `e5f6a7b8c9d0` — Phase 11 onboarding & notification hardening
7. `f6a7b8c9d0e1` — Durable `email_outbox` table for future Resend delivery
8. `g7b8c9d0e1f2` — AI interviews (`interview_sessions`, `interview_questions`) & notification events
9. `h8c9d0e1f2a3` — Automated AI hiring pipeline (`interview_pipelines`)

## Testing

### Backend (isolated in-memory SQLite; never touches PostgreSQL unless `TEST_DATABASE_URL` is set)
```powershell
cd yogyata_hire/backend
../.venv/Scripts/python.exe -m pytest
```

### Frontend Build & Type Check
```powershell
cd yogyata_hire/frontend
npm run build
```

### Frontend Smoke Tests (Node built-in test runner)
```powershell
cd yogyata_hire/frontend
node --test tests/*.test.mjs
```

## Deployment & Operations

### Docker (Backend)
```bash
cd yogyata_hire/backend
cp .env.example .env
# Edit .env with strong POSTGRES_PASSWORD and JWT_SECRET_KEY (never commit .env)

# 1. Start PostgreSQL 17 and wait until healthy
docker compose up -d db

# 2. Run migrations explicitly as a one-shot release step
docker compose --profile migrate run --rm migrate

# 3. Start the API container (API startup does NOT run Alembic migrations)
docker compose up --build -d api
```

- **Liveness:** `GET /api/v1/health` (does not query PostgreSQL; used by Docker `HEALTHCHECK`).
- **Readiness:** `GET /api/v1/health/db` (runs `SELECT 1`; returns `200` or `503`).
- **PostgreSQL 16 → 17 note:** Never mount an existing PG 16 data directory directly into `postgres:17-alpine`. Back up with `pg_dumpall`, start PG 17 on a new empty volume, restore, then run the `migrate` job.

### Frontend (Vercel)
- Set root directory to `frontend`, build command `npm run build`, output directory `dist`, and `VITE_API_BASE_URL` pointing to the deployed HTTPS backend URL ending in `/api/v1`.
- `frontend/vercel.json` handles SPA refresh rewrites.

### Production Checklist
- Set `ENVIRONMENT=production`, `DEBUG=false`, `DB_ECHO=false`, a strong random `JWT_SECRET_KEY`, explicit HTTPS `CORS_ORIGINS`, and explicit non-wildcard `ALLOWED_HOSTS`.
- Keep `API_DOCS_ENABLED=false` in staging/production (default).
- Remove the `ports:` mapping from the `db` service in production so PostgreSQL stays internal.
- Terminate TLS at a reverse proxy and set `TRUSTED_PROXY_IPS` only to actual proxy IPs/CIDRs (never `*`). Keep Uvicorn proxy-header flags aligned.
- Keep `--workers 1` while using `InMemoryRateLimitMiddleware`.
- External LLM endpoints require HTTPS and block loopback/private/link-local/metadata addresses in staging/production.

## Security & Known Limitations

- **Security Controls:** Answer keys (`correct_answers`, `explanation`) are omitted from candidate assessment schemas. Project ZIP uploads are validated for extension, MIME, magic bytes, traversal, symlinks, encryption, duplicates, nested archives, and compression ratios — never extracted or executed. Resume downloads require owning candidate, admin, or approved recruiter with an explicitly linked application. Hiring decisions are append-only with row locking (`SELECT ... FOR UPDATE`), and internal notes/reasons are hidden from candidates. Defensive security headers and per-IP rate limiting are enabled by default.
- **Token Storage:** The SPA stores Bearer tokens in `localStorage` for cross-origin API calls (not equivalent to `HttpOnly` cookies).
- **Malware Scanning:** No antivirus scanner (e.g., ClamAV) is integrated for uploaded resumes or project ZIPs.
- **Email Delivery:** Disabled for the MVP (`EMAIL_NOTIFICATIONS_ENABLED=false`); the `email_outbox` table and `email_worker.py` are retained for future enablement.
- **Horizontal Scaling:** `InMemoryRateLimitMiddleware` and local `storage/uploads` are single-node only; use Redis/API-gateway rate limiting and object storage (S3/GCS) before scaling to multiple workers or replicas.
- **Account Deletion FK Ordering:** Because `project_evaluations` references `project_submissions` (`ON DELETE CASCADE`) and `users` (`ON DELETE SET NULL`), direct deletion of a user who both submitted and evaluated rows in the same project requires deleting child rows (`project_evaluations` → `project_submissions`) before `users`.
