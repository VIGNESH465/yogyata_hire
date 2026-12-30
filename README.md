# Yogyata — AI-Powered Recruitment & Onboarding Platform

Yogyata is an integrated full-stack MVP built with **React 18 + TypeScript + Vite** and **FastAPI + PostgreSQL 17 + SQLAlchemy 2.0 + Alembic**, supporting **Candidate**, **Recruiter**, and **Admin** portals.

## Features

- **Authentication & RBAC:** Real bcrypt password hashing, JWT access/refresh tokens with rotation and reuse detection, live-DB role enforcement (`candidate`, `recruiter`, `admin`), authenticated password change (`/api/v1/auth/change-password`), and CLI admin bootstrap (`python -m app.scripts.bootstrap_admin`). External email delivery is intentionally disabled; password reset via email is unavailable in this MVP.
- **Admin Portal (`/admin/*`):** Real platform metrics dashboard, recruiter approval/rejection queue (with review notes & in-app notifications), and user listing with suspend/activate controls.
- **Candidate Portal (`/candidate/*`):** Profile & structured portfolio CRUD, validated resume uploads/downloads (PDF/DOCX/TXT), job browsing & applications, application status history, candidate-safe AI resume screening feedback, quiz assessments, project ZIP/repo-URL submissions, evaluation reports, AI interviews, offers (with local PDF export via `jsPDF`), onboarding task tracking, and in-app notifications.
- **Recruiter Portal (`/recruiter/*`):** Dashboard metrics, company profile & approval status, job management (`draft`, `published`, `closed`, `archived`), applicant pipeline & review packets, candidate comparison, AI resume screening, structured quiz assessments, take-home project evaluation (AI + manual), AI interview assignment/review, append-only hiring decisions, offer draft/send/withdraw workflow, onboarding task management, and in-app notifications.
- **AI Integrations:** Configurable OpenAI-compatible (`openai`), Google Gemini (`gemini`), or opt-in deterministic `rule_based` screening/project evaluation. AI Interviews strictly require an LLM provider (`openai` or `gemini`) and fail honestly with HTTP 503 when unconfigured.

## Tech Stack

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, React Router 7, React Hook Form, Zod 4, `@hookform/resolvers` 7, `jsPDF` 4, Lucide React
- **Backend:** Python 3.13, FastAPI, PostgreSQL 17, SQLAlchemy 2.0, Alembic, Pydantic v2, PyJWT, bcrypt, pypdf, defusedxml, httpx

## Architecture

```text
yogyata_hire/
├── backend/
│   ├── app/
│   │   ├── api/v1/endpoints/   # 14 FastAPI routers (/api/v1/*)
│   │   ├── core/               # config, security, middleware, logging
│   │   ├── database/           # SQLAlchemy engine & session dependency
│   │   ├── models/             # 31 ORM tables (incl. AI interviews & email_outbox)
│   │   ├── schemas/            # Pydantic v2 contracts
│   │   ├── scripts/            # bootstrap_admin, email_worker
│   │   ├── services/           # domain services & AI provider integrations
│   │   └── utils/              # archive/url safety, pagination, datetime
│   ├── migrations/versions/    # Forward-only Alembic migrations
│   └── tests/                  # Pytest unit, security & integration suite
└── frontend/
    ├── src/
    │   ├── components/         # Shared UI, navigation, settings
    │   ├── context/            # Real JWT AuthContext & ToastContext
    │   ├── layouts/            # Public, Auth, Dashboard layouts
    │   ├── pages/              # public, auth, admin, candidate, recruiter
    │   ├── routes/             # AppRoutes & ProtectedRoute
    │   ├── services/           # Fetch API client & domain service modules
    │   └── types/              # Backend-aligned TypeScript contracts
    └── vercel.json             # SPA route fallback configuration
```

## Environment Variables

### Backend (`backend/.env` — copy from `backend/.env.example`)
- `ENVIRONMENT`, `DEBUG`, `API_V1_PREFIX`, `API_DOCS_ENABLED`
- `CORS_ORIGINS`, `ALLOWED_HOSTS`, `TRUSTED_PROXY_IPS`
- `POSTGRES_HOST`, `POSTGRES_PORT`, `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD` (or `DATABASE_URL`)
- `JWT_SECRET_KEY`, `JWT_ALGORITHM`, `ACCESS_TOKEN_EXPIRE_MINUTES`, `REFRESH_TOKEN_EXPIRE_DAYS`
- `UPLOAD_DIR`, `MAX_RESUME_SIZE_MB`, `MAX_PROJECT_ZIP_SIZE_MB`
- `AI_PROVIDER` (`disabled`, `openai`, `gemini`, or `rule_based`), `AI_API_KEY`, `AI_MODEL`, `AI_BASE_URL`, `GEMINI_BASE_URL`
- `RATE_LIMIT_ENABLED`, `RATE_LIMIT_AUTH_PER_MINUTE`, `RATE_LIMIT_API_PER_MINUTE`
- `EMAIL_NOTIFICATIONS_ENABLED=false` (kept disabled for MVP)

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
# Edit .env with PostgreSQL credentials, JWT_SECRET_KEY, and optional AI_PROVIDER/AI_API_KEY
alembic current
alembic upgrade head
python -m app.scripts.bootstrap_admin
uvicorn app.main:app --reload --port 8000
```

### 2. Frontend
```powershell
cd yogyata_hire/frontend
Copy-Item .env.example .env
npm install
npm run dev
```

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

## Deployment Notes

- **Backend:** Use `backend/Dockerfile` and `backend/docker-compose.yml` (`--workers 1` while using `InMemoryRateLimitMiddleware`). Run migrations explicitly via `alembic upgrade head` (or `docker compose --profile migrate run --rm migrate`). Set `ENVIRONMENT=production`, a strong random `JWT_SECRET_KEY`, HTTPS-only `CORS_ORIGINS`, and explicit `ALLOWED_HOSTS`.
- **Frontend (Vercel):** Set root directory to `frontend`, build command `npm run build`, output directory `dist`, and environment variable `VITE_API_BASE_URL` pointing to the deployed HTTPS backend URL ending in `/api/v1`. `frontend/vercel.json` handles SPA refresh rewrites.
- **Token Storage Note:** The SPA currently stores Bearer tokens in `localStorage` for cross-origin API calls; this is not equivalent to HttpOnly cookies.
