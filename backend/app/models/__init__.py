"""SQLAlchemy ORM models package.

All ORM model classes are imported here so Alembic's ``env.py`` automatically
discovers them via ``Base.metadata``.
"""

from app.models.application import ApplicationStatusHistory, JobApplication
from app.models.assessment import (
    Assessment,
    AssessmentAnswer,
    AssessmentAssignment,
    AssessmentQuestion,
)
from app.models.candidate_profile import (
    CandidateAchievement,
    CandidateEducation,
    CandidateExperience,
    CandidateProfile,
    CandidateProject,
    CandidateResume,
    CandidateSkill,
)
from app.models.email_outbox import EmailOutbox
from app.models.enums import (
    AIProcessingStatus,
    AccountStatus,
    ApplicationStatus,
    AssessmentAssignmentStatus,
    EmailEventType,
    EmailOutboxStatus,
    EmploymentType,
    ExtractionStatus,
    HiringDecisionType,
    InterviewDifficulty,
    InterviewStatus,
    JobStatus,
    NotificationEventType,
    OfferStatus,
    OnboardingStatus,
    OnboardingTaskStatus,
    ProjectAssignmentStatus,
    ProjectEvaluationSource,
    ProjectSubmissionStatus,
    QuestionType,
    RecruiterApprovalStatus,
    SkillProficiency,
    UserRole,
)
from app.models.hiring_decision import HiringDecision
from app.models.interview import InterviewQuestion, InterviewSession
from app.models.job import Job
from app.models.notification import Notification
from app.models.offer import Offer, OfferHistory
from app.models.onboarding import OnboardingRecord, OnboardingTask
from app.models.pipeline import InterviewPipeline
from app.models.project import (
    ProjectAssignment,
    ProjectCandidateAssignment,
    ProjectEvaluation,
    ProjectSubmission,
)
from app.models.recruiter_profile import RecruiterProfile
from app.models.refresh_token import RefreshToken
from app.models.screening import ResumeScreening
from app.models.user import User

__all__ = [
    "AIProcessingStatus",
    "AccountStatus",
    "ApplicationStatus",
    "ApplicationStatusHistory",
    "Assessment",
    "AssessmentAnswer",
    "AssessmentAssignment",
    "AssessmentAssignmentStatus",
    "AssessmentQuestion",
    "CandidateAchievement",
    "CandidateEducation",
    "CandidateExperience",
    "CandidateProfile",
    "CandidateProject",
    "CandidateResume",
    "CandidateSkill",
    "EmailEventType",
    "EmailOutbox",
    "EmailOutboxStatus",
    "EmploymentType",
    "ExtractionStatus",
    "HiringDecision",
    "HiringDecisionType",
    "InterviewDifficulty",
    "InterviewPipeline",
    "InterviewQuestion",
    "InterviewSession",
    "InterviewStatus",
    "Job",
    "JobApplication",
    "JobStatus",
    "Notification",
    "NotificationEventType",
    "Offer",
    "OfferHistory",
    "OfferStatus",
    "OnboardingRecord",
    "OnboardingStatus",
    "OnboardingTask",
    "OnboardingTaskStatus",
    "ProjectAssignment",
    "ProjectAssignmentStatus",
    "ProjectCandidateAssignment",
    "ProjectEvaluation",
    "ProjectEvaluationSource",
    "ProjectSubmission",
    "ProjectSubmissionStatus",
    "QuestionType",
    "RecruiterApprovalStatus",
    "RecruiterProfile",
    "RefreshToken",
    "ResumeScreening",
    "SkillProficiency",
    "User",
    "UserRole",
]
