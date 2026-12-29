"""Standalone background delivery worker for the transactional email outbox.

Run separately from Uvicorn so API requests never block on external email delivery:

    python -m app.scripts.email_worker
    python -m app.scripts.email_worker --once
"""

from __future__ import annotations

import argparse
import logging
import sys

from app.core.logging_config import configure_logging

logger = logging.getLogger(__name__)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Yogyata transactional email outbox worker.")
    parser.add_argument("--once", action="store_true", help="Process one batch and exit.")
    parser.add_argument("--batch-size", type=int, default=20, help="Maximum rows claimed per cycle.")
    parser.add_argument(
        "--poll-interval",
        type=float,
        default=5.0,
        help="Seconds to sleep when idle in continuous mode.",
    )
    parser.add_argument(
        "--allow-noop",
        action="store_true",
        help="Allow draining with NullEmailNotifier when EMAIL_NOTIFICATIONS_ENABLED is false.",
    )
    parser.add_argument(
        "--idempotency-key",
        dest="idempotency_keys",
        action="append",
        default=None,
        help="Optional repeatable filter to claim only specific outbox idempotency keys.",
    )
    args = parser.parse_args(argv)

    configure_logging()
    _ = args
    logger.info(
        "External email delivery is temporarily disabled for the MVP. "
        "Email worker exiting without claiming outbox rows."
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
