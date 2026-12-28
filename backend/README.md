# Yogyata Backend (Phase 1 – Foundation)

Centralized **FastAPI + PostgreSQL** API backend for **Yogyata**, supporting both the **Recruiter** and **Candidate** portals.

> **Scope note:** Phase 1 establishes only the backend foundation (app setup, config, security helpers, SQLAlchemy 2.0 connection management, Alembic migrations, health endpoints, and tests). Authentication endpoints and domain modules will be implemented in subsequent phases.

---

## Project Structure

```text
backend/
├── app/
│   ├── main.py                  # FastAPI app factory, CORS, exception handling, router mount
│   ├── core/
│   │   ├── config.py            # Pydantic v2 Settings loaded from environment variables
│   │   └── security.py          # bcrypt password hashing and PyJWT helper utilities
│   ├── database/
│   │   ├── base.py              # SQLAlchemy 2.0 DeclarativeBase, naming conventions, TimestampMixin
│   │   └── connection.py        # Engine factory, SessionLocal, get_db dependency, DB health helper
│   ├── models/                  # ORM models (registered on Base.metadata for Alembic)
│   ├── schemas/                 # Pydantic request/response schemas
│   │   └── health.py
│   ├── api/
│   │   └── v1/
│   │       ├── router.py        # Centralized /api/v1 router
│   │       └── endpoints/
│   │           └── health.py    # GET /api/v1/health and GET /api/v1/health/db
│   ├── services/                # Business logic layer
│   │   └── health_service.py
│   └── utils/                   # Shared helper utilities
├── migrations/
│   ├── env.py                   # Wired to app.core.config.get_settings() & Base.metadata
│   ├── script.py.mako
│   └── versions/
├── tests/
│   ├── conftest.py              # Isolated test settings & database fixtures
│   ├── test_config.py
│   ├── test_database.py
│   ├── test_health.py
│   └── test_security.py
├── alembic.ini
├── pytest.ini
├── .env.example
├── .gitignore
└── requirements.txt
```

---

## Prerequisites

- **Python 3.11+** (tested with Python 3.13)
- **PostgreSQL 14+** running locally (or accessible via network)

---

## 1. Installation

From the `backend/` directory:

```powershell
# Windows PowerShell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
```

```bash
# macOS / Linux
python3 -m venv .venv
source .venv/bin/activate
python -m pip install --upgrade pip
pip install -r requirements.txt
```

---

## 2. Environment & PostgreSQL Configuration

1. Create your local `.env` file from the template:

   ```powershell
   Copy-Item .env.example .env
   ```

2. Generate a strong JWT signing secret:

   ```powershell
   python -c "import secrets; print(secrets.token_urlsafe(48))"
   ```

3. Create a local PostgreSQL database and dedicated role (example using `psql`):

   ```sql
   CREATE USER yogyata_user WITH PASSWORD 'your_strong_local_password';
   CREATE DATABASE yogyata_dev OWNER yogyata_user;
   ```

4. Update `backend/.env` with your local PostgreSQL credentials and generated `JWT_SECRET_KEY`.
   Never commit `.env` to version control.

---

## 3. Database Migrations (Alembic)

Alembic reads the database URL from your environment settings via `migrations/env.py` and inspects `app.database.base.Base.metadata`.

> When adding new ORM models, import them in `app/models/__init__.py` so Alembic detects them during `--autogenerate`.

```powershell
# Check current revision status
alembic current

# Create a new migration after adding/updating models
alembic revision --autogenerate -m "describe your change"

# Apply all pending migrations
alembic upgrade head

# Roll back the last migration
alembic downgrade -1
```

---

## 4. Running the Development Server

From `backend/` with the virtual environment activated:

```powershell
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

- **Swagger UI:** `http://localhost:8000/docs`
- **ReDoc:** `http://localhost:8000/redoc`
- **OpenAPI JSON:** `http://localhost:8000/openapi.json`
- **API Base URL (matches frontend `VITE_API_BASE_URL` default):** `http://localhost:8000/api/v1`

### Health Endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/v1/health` | Application liveness check (`{"status": "healthy", "application": "Yogyata Backend"}`) |
| `GET` | `/api/v1/health/db` | PostgreSQL readiness check (`200` connected / `503` unavailable, no internal errors or credentials exposed) |

---

## 5. Running Tests

Tests use isolated settings and default to an in-memory SQLite database so the development PostgreSQL database is never modified.

```powershell
pytest
```

To run tests against a dedicated PostgreSQL **test** database:

```powershell
$env:TEST_DATABASE_URL="postgresql+psycopg://yogyata_user:password@localhost:5432/yogyata_test"
pytest
```

---

## Security Notes

- Passwords are hashed with `bcrypt` directly rather than `passlib` (which is unmaintained and incompatible with Python 3.13 and `bcrypt>=4.1`).
- JWT utilities use `PyJWT` and require `JWT_SECRET_KEY` to be explicitly provided via environment variables.
- Database URLs built from `POSTGRES_*` variables use SQLAlchemy `URL.create()` so special characters in passwords are safely escaped.
- Sensitive settings are stored as Pydantic `SecretStr` values to avoid leaking credentials in logs or tracebacks.
