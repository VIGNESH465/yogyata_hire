import getpass
import sys
from datetime import datetime, timezone
from sqlalchemy import select

from app.core.security import MAX_PASSWORD_BYTES, hash_password
from app.database.connection import get_session_factory
from app.models.enums import UserRole
from app.models.user import User
from app.schemas.auth import EMAIL_REGEX
from app.services.auth_service import revoke_all_user_refresh_tokens

email = input("Existing admin email: ").strip().lower()

if len(email) > 255 or not EMAIL_REGEX.match(email):
    raise SystemExit("Invalid email address.")

password = getpass.getpass("New admin password: ")
confirm = getpass.getpass("Confirm new admin password: ")

if password != confirm:
    raise SystemExit("Passwords do not match.")

if len(password) < 8:
    raise SystemExit("Password must contain at least 8 characters.")

if len(password.encode("utf-8")) > MAX_PASSWORD_BYTES:
    raise SystemExit("Password exceeds the 72-byte limit.")

session_factory = get_session_factory()

with session_factory() as db:
    try:
        user = db.execute(
            select(User)
            .where(User.email == email, User.role == UserRole.ADMIN)
            .with_for_update()
        ).scalar_one_or_none()

        if user is None:
            raise ValueError("No Admin account found.")

        user.password_hash = hash_password(password)

        revoke_all_user_refresh_tokens(
            db,
            user.id,
            revoked_at=datetime.now(timezone.utc)
        )

        db.commit()
        print("SUCCESS: Admin password reset. Refresh tokens revoked.")

    except Exception as exc:
        db.rollback()
        print(f"FAILED: {type(exc).__name__}")
        sys.exit(1)
