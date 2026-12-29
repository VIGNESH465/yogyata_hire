"""Reusable SQLAlchemy pagination helpers."""

from __future__ import annotations

from typing import Any

from sqlalchemy import Select, func, select
from sqlalchemy.orm import Session


def paginate_query(
    db: Session,
    stmt: Select[Any],
    *,
    page: int = 1,
    page_size: int = 20,
) -> tuple[list[Any], int]:
    """Execute a paginated SQLAlchemy 2.0 select statement.

    Returns ``(items, total_count)`` using a subquery count that preserves filters.
    """
    safe_page = max(1, page)
    safe_size = max(1, min(page_size, 100))

    count_stmt = select(func.count()).select_from(stmt.order_by(None).subquery())
    total = int(db.execute(count_stmt).scalar_one() or 0)

    offset = (safe_page - 1) * safe_size
    rows = db.execute(stmt.offset(offset).limit(safe_size)).scalars().all()
    return list(rows), total
