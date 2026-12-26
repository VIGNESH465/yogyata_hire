import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  MessageSquare,
  Clock,
  FileArchive,
  ArrowRight,
  BadgeCheck,
} from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import { PageHeader } from '../../components/common/PageHeader';
import { StatusBadge } from '../../components/common/StatusBadge';
import { ProgressBar } from '../../components/ui/ProgressBar';
import { EmptyState } from '../../components/common/EmptyState';
import { formatDate } from '../../utils/format';
import { getCandidateApplications } from '../../utils/candidate';

export function EvaluationReportsPage() {
  const { evaluations, submissions, applications, assessments, candidateProfile } = useAppData();
  const myApps = getCandidateApplications(applications, candidateProfile);
  const myAppIds = new Set(myApps.map((a) => a.id));

  const mine = evaluations.filter(
    (e) => myAppIds.has(e.applicationId) || e.candidateName === candidateProfile.name,
  );
  const pendingSubmissions = submissions.filter(
    (s) => myAppIds.has(s.applicationId) && !evaluations.some((ev) => ev.submissionId === s.id),
  );

  return (
    <div>
      <PageHeader
        title="Evaluation Reports"
        subtitle="Review your project evaluation outcome, recruiter-approved feedback, skill scores, strengths, and areas for improvement."
      />

      <div className="mb-6 flex items-start gap-3 rounded-2xl border border-brand-200 bg-brand-50/70 p-4 text-sm text-brand-900/80">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-brand-600" />
        <p>
          <strong>Decision support only:</strong> Automated project evaluations provide structured
          feedback to assist recruiters. Final hiring decisions are always made by the human hiring
          team, and only recruiter-approved feedback is shown as official feedback.
        </p>
      </div>

      {mine.length === 0 && pendingSubmissions.length === 0 ? (
        <EmptyState
          title="No evaluation reports yet"
          description="Once you submit an assigned project and it is reviewed, your detailed report will appear here."
          action={
            <Link to="/candidate/submissions" className="btn">
              Go to Project Submission
            </Link>
          }
        />
      ) : (
        <div className="space-y-6">
          {pendingSubmissions.length > 0 && (
            <section className="space-y-3">
              <h3 className="font-display text-base font-bold text-brand-900">
                Awaiting evaluation
              </h3>
              <div className="grid gap-4 md:grid-cols-2">
                {pendingSubmissions.map((sub) => {
                  const asm = assessments.find((a) => a.id === sub.assessmentId);
                  return (
                    <article key={sub.id} className="yg-card p-5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-display text-base font-bold text-brand-900">
                            {asm?.title ?? 'Project assessment'}
                          </p>
                          <p className="mt-0.5 flex items-center gap-1.5 text-xs text-brand-900/60">
                            <FileArchive className="h-3.5 w-3.5" />
                            {sub.fileName} ({sub.fileSizeKb} KB) · {sub.submittedAt}
                          </p>
                        </div>
                        <StatusBadge status={sub.status} />
                      </div>
                      <p className="mt-3 flex items-start gap-2 rounded-xl bg-amber-50/70 p-3 text-xs text-amber-900">
                        <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        Your archive is waiting for evaluation. The report and recruiter-approved
                        feedback will appear here once reviewed.
                      </p>
                      <Link
                        to="/candidate/submissions"
                        className="link mt-3 inline-flex items-center gap-1 text-xs"
                      >
                        View submission history
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </article>
                  );
                })}
              </div>
            </section>
          )}

          {mine.map((report) => {
            const approvedFeedback = report.recruiterFeedback?.trim();
            const passedTests = report.testResults.filter((t) => t.status === 'Passed').length;
            const flaggedTests = report.testResults.filter(
              (t) => t.status === 'Failed' || t.status === 'Warning',
            ).length;
            return (
              <article key={report.id} className="yg-card space-y-6 p-6 sm:p-8">
                {/* Outcome summary */}
                <div className="flex flex-col justify-between gap-4 border-b border-brand-100 pb-5 sm:flex-row sm:items-center">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-brand-600">
                      Evaluation outcome
                    </p>
                    <h3 className="mt-1 font-display text-xl font-extrabold text-brand-900">
                      {report.title}
                    </h3>
                    <p className="mt-1 text-xs text-brand-900/55">
                      Evaluated on {formatDate(report.evaluatedAt)}
                      {report.testResults.length > 0
                        ? ` · ${passedTests} passed, ${flaggedTests} flagged of ${report.testResults.length} checks`
                        : ''}
                    </p>
                    <p className="mt-2 max-w-2xl text-sm text-brand-900/75">{report.summary}</p>
                  </div>
                  <div className="flex shrink-0 flex-col items-start gap-2 sm:items-end">
                    <div className="rounded-2xl bg-brand-900 px-5 py-3 text-white">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-brand-200">
                        Overall Score
                      </p>
                      <p className="font-display text-3xl font-extrabold">
                        {report.overallScore}/100
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status="Evaluated" />
                      {approvedFeedback ? (
                        <StatusBadge
                          status="Reviewed"
                          className="border-emerald-200 bg-emerald-50 text-emerald-700"
                        />
                      ) : (
                        <StatusBadge status="Pending review" />
                      )}
                    </div>
                  </div>
                </div>

                {/* Recruiter-approved feedback */}
                {approvedFeedback ? (
                  <section className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-5">
                    <h4 className="flex items-center gap-2 text-sm font-bold text-emerald-900">
                      <BadgeCheck className="h-4 w-4 text-emerald-600" />
                      Recruiter-approved feedback
                    </h4>
                    <p className="mt-2 text-sm leading-relaxed text-emerald-950/85">
                      {approvedFeedback}
                    </p>
                    <p className="mt-2 text-[11px] font-medium text-emerald-800/70">
                      Approved by the hiring team as official feedback for this evaluation.
                    </p>
                  </section>
                ) : (
                  <section className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50/50 p-5">
                    <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                    <div>
                      <h4 className="text-sm font-bold text-amber-900">
                        Recruiter-approved feedback — awaiting recruiter review
                      </h4>
                      <p className="mt-1 text-xs leading-relaxed text-amber-900/80">
                        The hiring team has not added approved feedback for this report yet. The
                        automated scorecard and technical notes below are supporting context only
                        until a recruiter reviews your submission.
                      </p>
                    </div>
                  </section>
                )}

                {/* Skill-wise Breakdown */}
                <div>
                  <h4 className="mb-4 font-display text-base font-bold text-brand-900">
                    Skill-wise feedback scorecard
                  </h4>
                  <div className="grid gap-4 sm:grid-cols-2">
                    {report.scores.map((s) => (
                      <div key={s.label} className="rounded-xl border border-brand-100 bg-brand-50/30 p-4">
                        <ProgressBar
                          label={s.label}
                          value={s.score}
                          showValue
                          tone={s.score >= 85 ? 'emerald' : s.score >= 70 ? 'brand' : 'amber'}
                        />
                        <p className="mt-2 text-xs text-brand-900/65">{s.note}</p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Strengths & Improvements */}
                <div className="grid gap-5 md:grid-cols-2">
                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-5">
                    <h4 className="flex items-center gap-2 text-sm font-bold text-emerald-900">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      Strengths
                    </h4>
                    <ul className="mt-3 space-y-2 text-sm text-emerald-950/80">
                      {report.strengths.map((item) => (
                        <li key={item}>• {item}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-2xl border border-amber-200 bg-amber-50/40 p-5">
                    <h4 className="flex items-center gap-2 text-sm font-bold text-amber-900">
                      <AlertCircle className="h-4 w-4 text-amber-600" />
                      Improvement areas
                    </h4>
                    <ul className="mt-3 space-y-2 text-sm text-amber-950/80">
                      {report.improvements.map((item) => (
                        <li key={item}>• {item}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* Technical feedback */}
                <div className="rounded-xl border border-brand-100 bg-surface-subtle p-4">
                  <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-brand-900/60">
                    <MessageSquare className="h-3.5 w-3.5" />
                    Automated technical feedback (supporting context)
                  </p>
                  <p className="mt-2 text-sm leading-relaxed text-brand-900/75">
                    {report.technicalFeedback}
                  </p>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
