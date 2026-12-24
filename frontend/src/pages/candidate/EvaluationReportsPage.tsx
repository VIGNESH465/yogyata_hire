import { ShieldCheck, CheckCircle2, AlertCircle, MessageSquare } from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import { PageHeader } from '../../components/common/PageHeader';
import { StatusBadge } from '../../components/common/StatusBadge';
import { ProgressBar } from '../../components/ui/ProgressBar';
import { EmptyState } from '../../components/common/EmptyState';
import { formatDate } from '../../utils/format';

export function EvaluationReportsPage() {
  const { evaluations, candidateProfile } = useAppData();
  const mine = evaluations.filter(
    (e) => e.candidateName === candidateProfile.name || e.applicationId === 'app-201',
  );

  return (
    <div>
      <PageHeader
        title="Evaluation Reports"
        subtitle="Review structured project scores, skill feedback, strengths, and areas for improvement."
      />

      <div className="mb-6 flex items-start gap-3 rounded-2xl border border-brand-200 bg-brand-50/70 p-4 text-sm text-brand-900/80">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-brand-600" />
        <p>
          <strong>Decision support only:</strong> Automated project evaluations provide structured feedback to assist recruiters. Final hiring decisions are always made by the human hiring team.
        </p>
      </div>

      {mine.length === 0 ? (
        <EmptyState
          title="No evaluation reports yet"
          description="Once your project submission is reviewed, your detailed report will appear here."
        />
      ) : (
        <div className="space-y-6">
          {mine.map((report) => (
            <article key={report.id} className="yg-card space-y-6 p-6 sm:p-8">
              <div className="flex flex-col justify-between gap-4 border-b border-brand-100 pb-5 sm:flex-row sm:items-center">
                <div>
                  <p className="text-xs font-semibold text-brand-900/55">
                    Evaluated on {formatDate(report.evaluatedAt)}
                  </p>
                  <h3 className="mt-1 font-display text-xl font-extrabold text-brand-900">
                    {report.title}
                  </h3>
                  <p className="mt-2 max-w-2xl text-sm text-brand-900/75">{report.summary}</p>
                </div>
                <div className="flex shrink-0 flex-col items-start gap-2 sm:items-end">
                  <div className="rounded-2xl bg-brand-900 px-5 py-3 text-white">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-brand-200">
                      Overall Score
                    </p>
                    <p className="font-display text-3xl font-extrabold">{report.overallScore}/100</p>
                  </div>
                  <StatusBadge status="Evaluated" />
                </div>
              </div>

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

              {/* Technical + Recruiter feedback */}
              <div className="grid gap-5 md:grid-cols-2">
                <div className="rounded-xl border border-brand-100 p-4">
                  <p className="text-xs font-bold uppercase tracking-wider text-brand-600">
                    Technical feedback
                  </p>
                  <p className="mt-2 text-sm leading-relaxed text-brand-900/75">
                    {report.technicalFeedback}
                  </p>
                </div>
                <div className="rounded-xl border border-brand-100 bg-surface-subtle p-4">
                  <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-brand-900/60">
                    <MessageSquare className="h-3.5 w-3.5" />
                    Recruiter feedback
                  </p>
                  <p className="mt-2 text-sm leading-relaxed text-brand-900/75">
                    {report.recruiterFeedback || 'Recruiter feedback has not been added yet.'}
                  </p>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
