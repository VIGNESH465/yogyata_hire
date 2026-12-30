"""Shared domain enums for users, jobs, hiring workflows, and notifications."""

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


class SkillProficiency(str, Enum):
    """Candidate self-reported technical skill proficiency."""

    BEGINNER = "beginner"
    INTERMEDIATE = "intermediate"
    ADVANCED = "advanced"
    EXPERT = "expert"


class ExtractionStatus(str, Enum):
    """Resume text extraction status."""

    COMPLETED = "completed"
    PARTIAL = "partial"
    FAILED = "failed"


class EmploymentType(str, Enum):
    """Employment classification for job postings and offers."""

    FULL_TIME = "full_time"
    PART_TIME = "part_time"
    CONTRACT = "contract"
    INTERNSHIP = "internship"
    FREELANCE = "freelance"


class JobStatus(str, Enum):
    """Lifecycle status for recruiter job postings."""

    DRAFT = "draft"
    PUBLISHED = "published"
    CLOSED = "closed"
    ARCHIVED = "archived"


class ApplicationStatus(str, Enum):
    """Candidate job application pipeline stages."""

    APPLIED = "applied"
    SCREENING = "screening"
    SHORTLISTED = "shortlisted"
    ASSESSMENT = "assessment"
    PROJECT_EVALUATION = "project_evaluation"
    SELECTED = "selected"
    REJECTED = "rejected"
    WITHDRAWN = "withdrawn"


class AIProcessingStatus(str, Enum):
    """Outcome status for AI screening or project evaluation runs."""

    COMPLETED = "completed"
    FAILED = "failed"


class QuestionType(str, Enum):
    """Supported assessment question types."""

    SINGLE_CHOICE = "single_choice"
    MULTIPLE_CHOICE = "multiple_choice"
    TRUE_FALSE = "true_false"
    SHORT_ANSWER = "short_answer"


class AssessmentAssignmentStatus(str, Enum):
    """Lifecycle state of a candidate's assigned assessment."""

    ASSIGNED = "assigned"
    IN_PROGRESS = "in_progress"
    SUBMITTED = "submitted"
    EVALUATED = "evaluated"
    EXPIRED = "expired"


class ProjectAssignmentStatus(str, Enum):
    """Lifecycle state of a candidate's assigned project."""

    ASSIGNED = "assigned"
    SUBMITTED = "submitted"
    EVALUATED = "evaluated"
    LATE = "late"


class ProjectSubmissionStatus(str, Enum):
    """Status of an individual uploaded project submission."""

    SUBMITTED = "submitted"
    EVALUATED = "evaluated"
    REJECTED_ARCHIVE = "rejected_archive"


class ProjectEvaluationSource(str, Enum):
    """Origin of a project evaluation record."""

    AI = "ai"
    MANUAL = "manual"


class HiringDecisionType(str, Enum):
    """Structured recruiter hiring decisions."""

    SHORTLIST = "shortlist"
    MOVE_TO_ASSESSMENT = "move_to_assessment"
    MOVE_TO_PROJECT = "move_to_project"
    SELECT = "select"
    REJECT = "reject"
    HOLD = "hold"


class OfferStatus(str, Enum):
    """Lifecycle status of an employment offer."""

    DRAFT = "draft"
    SENT = "sent"
    ACCEPTED = "accepted"
    DECLINED = "declined"
    EXPIRED = "expired"
    WITHDRAWN = "withdrawn"


class OnboardingStatus(str, Enum):
    """Overall onboarding record status."""

    PENDING = "pending"
    IN_PROGRESS = "in_progress"
    COMPLETED = "completed"


class OnboardingTaskStatus(str, Enum):
    """Individual onboarding task completion status."""

    PENDING = "pending"
    IN_PROGRESS = "in_progress"
    COMPLETED = "completed"


class InterviewStatus(str, Enum):
    """Lifecycle state of an AI interview session."""

    ASSIGNED = "assigned"
    IN_PROGRESS = "in_progress"
    COMPLETED = "completed"


class InterviewDifficulty(str, Enum):
    """Configured difficulty level for an AI interview session."""

    ENTRY = "entry"
    INTERMEDIATE = "intermediate"
    SENIOR = "senior"


class NotificationEventType(str, Enum):
    """Supported in-app notification event types."""

    RECRUITER_APPROVED = "recruiter_approved"
    RECRUITER_REJECTED = "recruiter_rejected"
    APPLICATION_SUBMITTED = "application_submitted"
    APPLICATION_STATUS_CHANGED = "application_status_changed"
    ASSESSMENT_ASSIGNED = "assessment_assigned"
    ASSESSMENT_COMPLETED = "assessment_completed"
    PROJECT_ASSIGNED = "project_assigned"
    PROJECT_SUBMITTED = "project_submitted"
    PROJECT_EVALUATED = "project_evaluated"
    INTERVIEW_ASSIGNED = "interview_assigned"
    INTERVIEW_COMPLETED = "interview_completed"
    HIRING_DECISION_UPDATED = "hiring_decision_updated"
    OFFER_RECEIVED = "offer_received"
    OFFER_ACCEPTED = "offer_accepted"
    OFFER_DECLINED = "offer_declined"
    OFFER_WITHDRAWN = "offer_withdrawn"
    ONBOARDING_TASK_ASSIGNED = "onboarding_task_assigned"
    ONBOARDING_TASK_COMPLETED = "onboarding_task_completed"
    ONBOARDING_COMPLETED = "onboarding_completed"


class EmailOutboxStatus(str, Enum):
    """Lifecycle status of a transactional email outbox record."""

    PENDING = "pending"
    PROCESSING = "processing"
    SENT = "sent"
    FAILED = "failed"


class EmailEventType(str, Enum):
    """Supported transactional email event types."""

    CANDIDATE_WELCOME = "candidate_welcome"
    RECRUITER_REGISTERED = "recruiter_registered"
    ADMIN_RECRUITER_REGISTERED = "admin_recruiter_registered"
    RECRUITER_APPROVED = "recruiter_approved"
    RECRUITER_REJECTED = "recruiter_rejected"
    CANDIDATE_SELECTED = "candidate_selected"
    CANDIDATE_REJECTED = "candidate_rejected"
    OFFER_SENT = "offer_sent"
    OFFER_ACCEPTED_CANDIDATE = "offer_accepted_candidate"
    OFFER_ACCEPTED_RECRUITER = "offer_accepted_recruiter"
    OFFER_DECLINED_CANDIDATE = "offer_declined_candidate"
    OFFER_DECLINED_RECRUITER = "offer_declined_recruiter"
    OFFER_WITHDRAWN = "offer_withdrawn"
