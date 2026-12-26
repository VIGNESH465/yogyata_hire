import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  FileText,
  ShieldCheck,
  ClipboardList,
  Gift,
  MessageSquare,
  ArrowRight,
  AlertCircle,
} from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import { StatusBadge } from '../../components/common/StatusBadge';
import { EmptyState } from '../../components/common/EmptyState';
import { DeadlineBadge } from '../../components/common/DeadlineBadge';
import { ApplicationTimeline } from '../../components/candidate/ApplicationTimeline';
import { ProgressBar } from '../../components/ui/ProgressBar';
import { formatDate } from '../../utils/format';
import { getApplicationNextStep, getApplicationTimeline } from '../../utils/candidate';
import { getEffectiveOfferStatus } from '../../utils/offers';

export function ApplicationDetailsPage() {
  const { id } = useParams();
  const {
    applications,
    jobs,
    assessments,
    submissions,
    interviews,
    evaluations,
    offers,
  } = useAppData();
  const app = applications.find((a) => a.id === id);

  if (!app) {
    return (
      <EmptyState
        title="Application not found"
        description="Return to your applications list to select an active application."
        action={<Link to="/candidate/applications" className="btn">My Applications</Link>}
      />
    );
  }

  const job = jobs.find((j) => j.id === app.jobId);
  const appSubs = submissions.filter((s) => s.applicationId === app.id);
  const sub = appSubs[0];
  const assessment =
    assessments.find((a) => a.assignedCandidateIds.includes(app.id)) ??
    assessments.find((a) => a.jobId === app.jobId);
  const interview = interviews.find((i) => i.applicationId === app.id);
  const report = sub
    ? evaluations.find((e) => e.submissionId === sub.id)
    : evaluations.find((e) => e.applicationId === app.id);
  const offer = offers.find((o) => o.applicationId === app.id);
  const timeline = getApplicationTimeline(app);
  const nextStep = getApplicationNextStep(app, { submissions, evaluations, offers, assessments });
  const offerStatus = offer ? getEffectiveOfferStatus(offer) : null;

  return (
    <div className="max-w-4xl space-y-6">
      <Link
        to="/candidate/applications"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 hover:underline"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to my applications
      </Link>

      <div className="yg-card p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-brand-100 pb-5">
          <div>
            <h2 className="font-display text-2xl font-extrabold text-brand-900">
              {job?.title ?? 'Role'}
            </h2>
            <p className="mt-1 text-sm text-brand-900/65">
              {job?.company} · Applied on {formatDate(app.appliedAt)} · Resume: {app.resumeName}
            </p>
          </div>
          <StatusBadge status={app.stage} />
        </div>

        {/* Status Cards */}
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-brand-100 bg-brand-50/40 p-4">
            <p className="text-xs font-semibold text-brand-900/55">Screening Status</p>
            <div className="mt-2">
              <StatusBadge status={app.screeningStatus} />
            </div>
            <Link to="/candidate/screening" className="link mt-2 inline-block text-xs">
              View screening feedback
            </Link>
          </div>
          <div className="rounded-xl border border-brand-100 bg-brand-50/40 p-4">
            <p className="text-xs font-semibold text-brand-900/55">Assessment Status</p>
            <div className="mt-2">
              <StatusBadge status={sub ? sub.status : assessment ? 'Assessment Pending' : 'Not Started'} />
            </div>
            {assessment && (
              <p className="mt-2 text-[11px] text-brand-900/55">{assessment.title}</p>
            )}
          </div>
          <div className="rounded-xl border border-brand-100 bg-brand-50/40 p-4">
            <p className="text-xs font-semibold text-brand-900/55">Interview Status</p>
            <div className="mt-2">
              <StatusBadge status={interview ? interview.status : 'Not Started'} />
            </div>
            {interview && (
              <p className="mt-2 text-[11px] text-brand-900/55">
                {formatDate(interview.scheduledDate)} · {interview.durationMinutes} min
              </p>
            )}
          </div>
          <div className="rounded-xl border border-brand-100 bg-brand-50/40 p-4">
            <p className="text-xs font-semibold text-brand-900/55">Selection Status</p>
            <div className="mt-2">
              <StatusBadge
                status={
                  app.stage === 'Selected' || offerStatus === 'Accepted'
                    ? 'Selected'
                    : app.stage === 'Rejected'
                      ? 'Rejected'
                      : 'Pending'
                }
              />
            </div>
            {offerStatus && (
              <p className="mt-2 text-[11px] text-brand-900/55">Offer: {offerStatus}</p>
            )}
          </div>
        </div>

        {/* Next Step */}
        <div className="mt-6 flex flex-col justify-between gap-3 rounded-2xl border border-brand-200 bg-brand-50/60 p-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-brand-600">
              What happens next
            </p>
            <p className="mt-1 font-display text-base font-bold text-brand-900">{nextStep.label}</p>
            <p className="mt-0.5 text-sm text-brand-900/70">{nextStep.description}</p>
          </div>
          <Link to={nextStep.to} className="btn shrink-0 px-4 py-2 text-xs">
            {nextStep.cta}
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {/* Full Stage Timeline */}
        <div className="mt-8">
          <h3 className="mb-4 font-display text-base font-bold text-brand-900">
            Application timeline
          </h3>
          <ApplicationTimeline events={timeline} />
        </div>

        {app.recruiterNote && (
          <div className="mt-5 rounded-xl border border-brand-200 bg-brand-50/60 p-4 text-sm text-brand-900/80">
            <strong className="text-brand-900">Recruiter update:</strong> {app.recruiterNote}
          </div>
        )}

        {/* Linked records */}
        <div className="mt-8">
          <h3 className="mb-4 font-display text-base font-bold text-brand-900">
            Linked screening, assessment, report &amp; offer
          </h3>
          <div className="grid gap-4 md:grid-cols-2">
            {/* Screening summary */}
            <section className="rounded-2xl border border-brand-100 p-5">
              <div className="flex items-center justify-between gap-2">
                <h4 className="flex items-center gap-2 text-sm font-bold text-brand-900">
                  <ShieldCheck className="h-4 w-4 text-brand-600" />
                  AI Resume Screening
                </h4>
                <StatusBadge status={app.screeningStatus} />
              </div>
              <p className="mt-2 text-xs text-brand-900/70">{app.screeningSummary}</p>
              <Link
                to="/candidate/screening"
                className="link mt-3 inline-flex items-center gap-1 text-xs"
              >
                Open screening progress
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </section>

            {/* Assessment & submission */}
            <section className="rounded-2xl border border-brand-100 p-5">
              <div className="flex items-center justify-between gap-2">
                <h4 className="flex items-center gap-2 text-sm font-bold text-brand-900">
                  <ClipboardList className="h-4 w-4 text-brand-600" />
                  Assessment &amp; submission
                </h4>
                <StatusBadge
                  status={sub ? sub.status : assessment ? assessment.status : 'Not Started'}
                />
              </div>
              {assessment ? (
                <div className="mt-2 space-y-1.5 text-xs text-brand-900/70">
                  <p className="text-sm font-semibold text-brand-900">{assessment.title}</p>
                  <DeadlineBadge date={assessment.dueDate} prefix="Due" />
                  {sub ? (
                    <p className="flex items-center gap-1.5 font-medium text-brand-700">
                      <FileText className="h-3.5 w-3.5" />
                      {sub.fileName} ({sub.fileSizeKb} KB) · {sub.submittedAt}
                    </p>
                  ) : (
                    <p>No project archive submitted yet.</p>
                  )}
                </div>
              ) : (
                <p className="mt-2 text-xs text-brand-900/60">
                  No assessment has been assigned for this application yet.
                </p>
              )}
              <div className="mt-3 flex flex-wrap gap-3">
                {assessment && (
                  <Link
                    to="/candidate/assessments"
                    className="link inline-flex items-center gap-1 text-xs"
                  >
                    View assessment brief
                  </Link>
                )}
                <Link
                  to="/candidate/submissions"
                  className="link inline-flex items-center gap-1 text-xs"
                >
                  {sub ? 'Submission history' : 'Submit project'}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </section>

            {/* Evaluation report */}
            <section className="rounded-2xl border border-brand-100 p-5">
              <div className="flex items-center justify-between gap-2">
                <h4 className="flex items-center gap-2 text-sm font-bold text-brand-900">
                  <MessageSquare className="h-4 w-4 text-brand-600" />
                  Evaluation report
                </h4>
                <StatusBadge status={report ? 'Evaluated' : sub ? 'Waiting for evaluation' : 'Not Started'} />
              </div>
              {report ? (
                <div className="mt-3 space-y-2">
                  <ProgressBar
                    label="Overall project score"
                    value={report.overallScore}
                    showValue
                    tone={report.overallScore >= 85 ? 'emerald' : report.overallScore >= 70 ? 'brand' : 'amber'}
                  />
                  <p className="text-xs text-brand-900/65">Evaluated on {formatDate(report.evaluatedAt)}</p>
                  <p className="flex items-start gap-1.5 rounded-lg bg-brand-50/60 px-3 py-2 text-xs text-brand-900/75">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                    {report.recruiterFeedback?.trim()
                      ? 'Recruiter-approved feedback is available in your report.'
                      : 'Awaiting recruiter-approved feedback.'}
                  </p>
                </div>
              ) : (
                <p className="mt-2 flex items-start gap-2 text-xs text-brand-900/60">
                  <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  {sub
                    ? 'Your submission is waiting for evaluation. The report will appear here once completed.'
                    : 'Evaluation reports appear after you submit an assigned project and it is evaluated.'}
                </p>
              )}
              <Link
                to="/candidate/evaluations"
                className="link mt-3 inline-flex items-center gap-1 text-xs"
              >
                Open evaluation reports
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </section>

            {/* Offer */}
            <section className="rounded-2xl border border-brand-100 p-5">
              <div className="flex items-center justify-between gap-2">
                <h4 className="flex items-center gap-2 text-sm font-bold text-brand-900">
                  <Gift className="h-4 w-4 text-brand-600" />
                  Offer
                </h4>
                <StatusBadge status={offerStatus ?? 'Not Started'} />
              </div>
              {offer ? (
                <div className="mt-2 space-y-1.5 text-xs text-brand-900/70">
                  <p className="text-sm font-semibold text-brand-900">
                    {offer.jobTitle} · {offer.company}
                  </p>
                  <p>{offer.compensation} · Joining {formatDate(offer.joiningDate)}</p>
                  <DeadlineBadge date={offer.expiresAt} prefix="Respond by" />
                  {offerStatus === 'Pending' ? (
                    <p className="flex items-center gap-1.5 font-medium text-amber-800">
                      <AlertCircle className="h-3.5 w-3.5" />
                      Awaiting your response
                    </p>
                  ) : (
                    <p>Offer status: {offerStatus}</p>
                  )}
                </div>
              ) : (
                <p className="mt-2 text-xs text-brand-900/60">
                  {app.stage === 'Selected'
                    ? 'You were selected — your offer letter will appear here once issued.'
                    : 'No offer has been issued for this application yet.'}
                </p>
              )}
              <Link
                to="/candidate/offers"
                className="link mt-3 inline-flex items-center gap-1 text-xs"
              >
                Open offers
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </section>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-3 border-t border-brand-100 pt-5">
          <Link to="/candidate/screening" className="btn-secondary">
            AI Resume Screening
          </Link>
          <Link to="/candidate/assessments" className="btn">
            Open Assessments
          </Link>
          <Link to="/candidate/submissions" className="btn-secondary">
            Project Submission
          </Link>
          <Link to="/candidate/evaluations" className="btn-secondary">
            Evaluation Reports
          </Link>
          <Link to="/candidate/interviews" className="btn-secondary">
            AI Interview
          </Link>
        </div>
      </div>
    </div>
  );
}
