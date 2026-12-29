"""Reusable HTML-escaped and plain-text templates for transactional emails."""

from __future__ import annotations

import html
from dataclasses import dataclass
from typing import Any
from urllib.parse import urlsplit

from app.models.enums import EmailEventType


@dataclass(frozen=True)
class RenderedEmail:
    """Rendered subject, plain-text body, and escaped HTML body."""

    subject: str
    text_body: str
    html_body: str


def _safe_url(raw_url: str | None) -> str | None:
    if not raw_url:
        return None
    cleaned = str(raw_url).strip()
    if not cleaned:
        return None
    parsed = urlsplit(cleaned)
    if parsed.scheme.lower() not in {"http", "https"} or not parsed.netloc:
        return None
    return cleaned


def _clean_text(value: Any, fallback: str = "") -> str:
    if value is None:
        return fallback
    cleaned = str(value).strip()
    return cleaned if cleaned else fallback


def _build_email(
    *,
    subject: str,
    heading: str,
    paragraphs: list[str],
    cta_label: str | None = None,
    cta_url: str | None = None,
    footer: str = "This is an automated message from Yogyata.",
) -> RenderedEmail:
    safe_cta = _safe_url(cta_url)

    text_lines = [heading, "", *paragraphs]
    if cta_label and safe_cta:
        text_lines.extend(["", f"{cta_label}: {safe_cta}"])
    text_lines.extend(["", footer])
    text_body = "\n".join(text_lines)

    html_paragraphs = "".join(
        f'<p style="margin:0 0 14px;color:#1e293b;font-size:15px;line-height:1.55;">'
        f"{html.escape(line, quote=True)}</p>"
        for line in paragraphs
    )
    cta_html = ""
    if cta_label and safe_cta:
        cta_html = (
            '<p style="margin:22px 0;">'
            f'<a href="{html.escape(safe_cta, quote=True)}" '
            'style="display:inline-block;background:#1d4ed8;color:#ffffff;'
            'text-decoration:none;font-weight:600;font-size:14px;'
            'padding:11px 20px;border-radius:8px;">'
            f"{html.escape(cta_label, quote=True)}</a></p>"
        )

    html_body = (
        "<!DOCTYPE html>"
        '<html lang="en"><head><meta charset="utf-8"><title>'
        f"{html.escape(subject, quote=True)}</title></head>"
        '<body style="margin:0;padding:24px;background:#f1f5f9;'
        'font-family:-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,sans-serif;">'
        '<div style="max-width:580px;margin:0 auto;background:#ffffff;'
        'border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">'
        '<div style="background:#0f2b5b;padding:20px 28px;">'
        '<p style="margin:0;color:#ffffff;font-size:18px;font-weight:700;">Yogyata</p>'
        "</div>"
        '<div style="padding:28px;">'
        f'<h1 style="margin:0 0 16px;color:#0f2b5b;font-size:20px;line-height:1.3;">'
        f"{html.escape(heading, quote=True)}</h1>"
        f"{html_paragraphs}"
        f"{cta_html}"
        '<hr style="border:none;border-top:1px solid #e2e8f0;margin:24px 0 14px;">'
        f'<p style="margin:0;color:#64748b;font-size:12px;line-height:1.4;">'
        f"{html.escape(footer, quote=True)}</p>"
        "</div></div></body></html>"
    )
    return RenderedEmail(subject=subject[:255], text_body=text_body, html_body=html_body)


def render_email(event_type: EmailEventType, data: dict[str, Any]) -> RenderedEmail:
    """Render a safe plain-text and HTML-escaped email for a known outbox event."""
    name = _clean_text(data.get("recipient_name"), "there")
    company = _clean_text(data.get("company_name"), "the hiring team")
    job_title = _clean_text(data.get("job_title"), "your application")
    base_url = _clean_text(data.get("frontend_base_url")).rstrip("/")

    if event_type == EmailEventType.CANDIDATE_WELCOME:
        return _build_email(
            subject="Welcome to Yogyata!",
            heading=f"Welcome to Yogyata, {name}!",
            paragraphs=[
                "Your candidate registration on Yogyata is confirmed and your account is ready.",
                "We are glad to have you here. Complete your profile, upload your resume, browse open roles, and track your applications from one place.",
            ],
            cta_label="Sign in to Yogyata",
            cta_url=f"{base_url}/login" if base_url else None,
        )

    if event_type == EmailEventType.RECRUITER_REGISTERED:
        return _build_email(
            subject="Your Yogyata recruiter registration is received.",
            heading=f"Registration received, {name}",
            paragraphs=[
                f"Your recruiter registration for {company} was successful.",
                "Your account is currently awaiting administrator approval (status: PENDING).",
                "Recruiter access to post jobs, review applicants, and manage hiring workflows will become available after an administrator approves your account.",
            ],
            cta_label="View account status",
            cta_url=f"{base_url}/login" if base_url else None,
        )

    if event_type == EmailEventType.ADMIN_RECRUITER_REGISTERED:
        rec_name = _clean_text(data.get("recruiter_name"), "A recruiter")
        rec_email = _clean_text(data.get("recruiter_email"))
        job_role = _clean_text(data.get("job_title"))
        role_clause = f" ({job_role})" if job_role else ""
        details = [
            f"Recruiter: {rec_name}{role_clause}",
            f"Company: {company}",
        ]
        if rec_email:
            details.append(f"Registration email: {rec_email}")
        return _build_email(
            subject="New recruiter registration requires approval.",
            heading="New recruiter request awaiting review",
            paragraphs=[
                f"{rec_name}{role_clause} from {company} has registered a recruiter account and requires administrator approval.",
                *details,
                "Please sign in to the Admin Console to review and approve or reject this request.",
            ],
            cta_label="Open Recruiter Management",
            cta_url=f"{base_url}/admin/recruiters" if base_url else None,
        )

    if event_type == EmailEventType.RECRUITER_APPROVED:
        paragraphs = [
            f"Congratulations! Your recruiter account for {company} has been approved by an administrator.",
            "You can now sign in to publish jobs, review applicants, run screening, assign assessments and projects, record hiring decisions, and issue offers.",
        ]
        review_note = _clean_text(data.get("review_note"))
        if review_note:
            paragraphs.append(f"Reviewer note: {review_note}")
        return _build_email(
            subject="Your Yogyata recruiter account has been approved!",
            heading=f"You are approved, {name}!",
            paragraphs=paragraphs,
            cta_label="Sign in to Recruiter Portal",
            cta_url=f"{base_url}/login" if base_url else None,
        )

    if event_type == EmailEventType.RECRUITER_REJECTED:
        paragraphs = [
            f"Thank you for your interest in recruiting with Yogyata for {company}.",
            "After review, your recruiter registration request has been rejected and access was not approved at this time.",
            "Recruiter login access has been disabled and any active sessions were revoked.",
        ]
        review_note = _clean_text(data.get("review_note"))
        if review_note:
            paragraphs.append(f"Reviewer note: {review_note}")
        return _build_email(
            subject="Update regarding your Yogyata recruiter registration.",
            heading=f"Recruiter registration update, {name}",
            paragraphs=paragraphs,
        )

    if event_type == EmailEventType.CANDIDATE_SELECTED:
        paragraphs = [
            f"Congratulations! Your application for {job_title} at {company} has been updated to Selected.",
            "Sign in to your candidate workspace to track the next steps and review any offer details once issued.",
        ]
        feedback = _clean_text(data.get("feedback"))
        if feedback:
            paragraphs.append(f"Feedback from the hiring team: {feedback}")
        return _build_email(
            subject=f"Application update: Selected for {job_title}",
            heading=f"Great news, {name}",
            paragraphs=paragraphs,
            cta_label="View Application",
            cta_url=f"{base_url}/candidate/applications" if base_url else None,
        )

    if event_type == EmailEventType.CANDIDATE_REJECTED:
        paragraphs = [
            f"Thank you for taking the time to apply for {job_title} at {company}.",
            "After careful review, your application will not be moving forward for this role.",
        ]
        feedback = _clean_text(data.get("feedback"))
        if feedback:
            paragraphs.append(f"Feedback from the hiring team: {feedback}")
        paragraphs.append("We encourage you to explore other open roles on Yogyata.")
        return _build_email(
            subject=f"Application update for {job_title}",
            heading=f"Update on your application, {name}",
            paragraphs=paragraphs,
            cta_label="Browse Open Roles",
            cta_url=f"{base_url}/candidate/jobs" if base_url else None,
        )

    if event_type == EmailEventType.OFFER_SENT:
        return _build_email(
            subject=f"Job offer received: {job_title}",
            heading=f"You have received an offer, {name}",
            paragraphs=[
                f"{company} has sent you a job offer for the role of {job_title}.",
                "Sign in to your candidate portal to review the offer terms and respond before the expiry date.",
            ],
            cta_label="Review Offer",
            cta_url=f"{base_url}/candidate/offers" if base_url else None,
        )

    if event_type == EmailEventType.OFFER_ACCEPTED_CANDIDATE:
        start_date = _clean_text(data.get("start_date"))
        start_line = (
            f"Your recorded start date is {start_date}."
            if start_date
            else "Check your onboarding dashboard for start date details."
        )
        return _build_email(
            subject=f"Offer acceptance confirmed: {job_title}",
            heading=f"Welcome aboard, {name}",
            paragraphs=[
                f"We have recorded your acceptance of the offer for {job_title} at {company}.",
                f"{start_line} Your onboarding checklist is now available in Yogyata.",
            ],
            cta_label="Open Onboarding",
            cta_url=f"{base_url}/candidate/onboarding" if base_url else None,
        )

    if event_type == EmailEventType.OFFER_ACCEPTED_RECRUITER:
        candidate_name = _clean_text(data.get("candidate_name"), "The candidate")
        return _build_email(
            subject=f"Offer accepted: {candidate_name} ({job_title})",
            heading="Offer accepted",
            paragraphs=[
                f"{candidate_name} has accepted the job offer for {job_title}.",
                "An onboarding record has been created in your recruiter workspace.",
            ],
            cta_label="Manage Onboarding",
            cta_url=f"{base_url}/recruiter/onboarding" if base_url else None,
        )

    if event_type == EmailEventType.OFFER_DECLINED_CANDIDATE:
        return _build_email(
            subject=f"Offer response recorded: {job_title}",
            heading=f"Offer declined confirmation, {name}",
            paragraphs=[
                f"We have recorded that you declined the offer for {job_title} at {company}.",
                "You can continue exploring open opportunities on Yogyata at any time.",
            ],
            cta_label="Browse Open Roles",
            cta_url=f"{base_url}/candidate/jobs" if base_url else None,
        )

    if event_type == EmailEventType.OFFER_DECLINED_RECRUITER:
        candidate_name = _clean_text(data.get("candidate_name"), "The candidate")
        return _build_email(
            subject=f"Offer declined: {candidate_name} ({job_title})",
            heading="Offer declined",
            paragraphs=[
                f"{candidate_name} has declined the job offer for {job_title}.",
                "Sign in to the Offer Management portal to review your hiring pipeline.",
            ],
            cta_label="View Offers",
            cta_url=f"{base_url}/recruiter/offers" if base_url else None,
        )

    if event_type == EmailEventType.OFFER_WITHDRAWN:
        return _build_email(
            subject=f"Job offer withdrawn: {job_title}",
            heading=f"Offer update, {name}",
            paragraphs=[
                f"The job offer for {job_title} at {company} has been withdrawn by the hiring team.",
                "Sign in to your candidate portal to view the updated status.",
            ],
            cta_label="View Offers",
            cta_url=f"{base_url}/candidate/offers" if base_url else None,
        )

    raise ValueError(f"Unsupported email event type: {event_type}")
