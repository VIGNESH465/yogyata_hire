"""Shared domain enums for users, account status, and recruiter approvals."""

from __future__ import annotations

from enum import Enum


class UserRole(str, Enum):
    """Primary user roles across the Yogyata platform."""

    CANDIDATE = "candidate"
    RECRUITER = "recruiter"
    ADMIN = "admin"


class AccountStatus(str, Enum):
    """Account lifecycle state on the shared ``users`` table."""

    ACTIVE = "active"
    INACTIVE = "inactive"
    SUSPENDED = "suspended"


class RecruiterApprovalStatus(str, Enum):
    """Approval workflow state for recruiter accounts."""

    PENDING = "pending"
    APPROVED = "approved"
    REJECTED = "rejected"
