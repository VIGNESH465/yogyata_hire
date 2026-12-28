"""Controlled CLI utility to bootstrap an initial administrator account.

Admin creation is intentionally excluded from all public HTTP APIs and no
credentials are hardcoded. Supply values via environment variables:

    ADMIN_EMAIL, ADMIN_FULL_NAME, ADMIN_PASSWORD

or run interactively (password input is hidden with ``getpass``):

    python -m app.scripts.bootstrap_admin
"""

from __future__ import annotations

import getpass
import os
import sys

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import MAX_PASSWORD_BYTES, hash_password
from app.database.connection import get_session_factory
from app.models.enums import AccountStatus, UserRole
from app.models.user import User
from app.schemas.auth import EMAIL_REGEX


def create_admin_user(
    db: Session,
    email: str,
    full_name: str,
    password: str,
) -> tuple[bool, User]:
    """Create an active admin user if ``email`` does not already exist.

    Returns ``(created, user)``. Never overwrites or elevates an existing account.
    """
    normalized_email = email.strip().lower()
    cleaned_name = full_name.strip()

    if len(normalized_email) > 255 or not EMAIL_REGEX.match(normalized_email):
        raise ValueError("Invalid admin email address.")
    if len(cleaned_name) < 2:
        raise ValueError("Admin full name must be at least 2 characters.")
    if len(password) < 8:
        raise ValueError("Admin password must be at least 8 characters.")
    if len(password.encode("utf-8")) > MAX_PASSWORD_BYTES:
        raise ValueError(f"Admin password must not exceed {MAX_PASSWORD_BYTES} UTF-8 bytes.")

    existing = db.execute(
        select(User).where(User.email == normalized_email)
    ).scalar_one_or_none()
    if existing is not None:
        return False, existing

    admin_user = User(
        email=normalized_email,
        full_name=cleaned_name,
        password_hash=hash_password(password),
        role=UserRole.ADMIN,
        account_status=AccountStatus.ACTIVE,
    )
    db.add(admin_user)
    db.commit()
    db.refresh(admin_user)
    return True, admin_user


def _read_value(env_name: str, prompt_text: str, secret: bool = False) -> str:
    value = os.getenv(env_name, "").strip()
    if value:
        return value
    if secret:
        return getpass.getpass(prompt_text)
    return input(prompt_text).strip()


def main() -> int:
    try:
        email = _read_value("ADMIN_EMAIL", "Admin email: ")
        full_name = _read_value("ADMIN_FULL_NAME", "Admin full name: ")
        password = _read_value("ADMIN_PASSWORD", "Admin password: ", secret=True)
        if not os.getenv("ADMIN_PASSWORD"):
            confirm = getpass.getpass("Confirm admin password: ")
            if password != confirm:
                print("Error: passwords do not match.", file=sys.stderr)
                return 1
    except (EOFError, KeyboardInterrupt):
        print("\nAborted.", file=sys.stderr)
        return 1

    session_factory = get_session_factory()
    with session_factory() as db:
        try:
            created, user = create_admin_user(db, email, full_name, password)
        except ValueError as exc:
            print(f"Error: {exc}", file=sys.stderr)
            return 1

    if not created:
        print(
            f"Admin bootstrap skipped: an account with email '{user.email}' "
            f"already exists (role={user.role.value})."
        )
        return 0

    print(f"Admin account created successfully for '{user.email}' (id={user.id}).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
