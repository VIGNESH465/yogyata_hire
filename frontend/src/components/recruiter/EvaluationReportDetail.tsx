import { CheckCircle2, AlertTriangle, Lightbulb, TestTube2, MessageSquareText } from 'lucide-react';
import { EvaluationReport } from '../../types';
import { StatusBadge } from '../common/StatusBadge';
import { ProgressBar } from '../ui/ProgressBar';
import { formatDateTime } from '../../utils/format';

export function EvaluationReportDetail({ report }: { report: EvaluationReport }) {
  const count = (status: string) => report.testResults.filter((t) => t.status === status).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-2xl bg-gradient-to-br from-brand-900 to-brand-700 p-5 text-white sm:flex-row sm:items-center">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-brand-200">
            {report.candidateName} · Detailed evaluation report
          </p>
          <h4 className="mt-1 font-display text-xl font-extrabold">{report.title}</h4>
          <p className="mt-1 text-xs text-brand-100/80">Evaluated {formatDateTime(report.evaluatedAt)}</p>
        </div>
        <div className="shrink-0 rounded-2xl bg-white/10 px-5 py-3 text-center">
          <p className="text-[10px] font-bold uppercase tracking-wider text-brand-200">Overall</p>
          <p className="font-display text-3xl font-extrabold">{report.overallScore}/100</p>
        </div>
      </div>

      <section>
        <h5 className="mb-2 text-xs font-bold uppercase tracking-wider text-brand-900/60">Summary</h5>
        <p className="text-sm leading-relaxed text-brand-900/80">{report.summary}</p>
      </section>

      <section>
        <h5 className="mb-2 text-xs font-bold uppercase tracking-wider text-brand-900/60">Rubric scores</h5>
        <div className="grid gap-3 sm:grid-cols-2">
          {report.scores.map((score) => (
            <div key={score.label} className="rounded-xl border border-brand-100 bg-brand-50/40 p-3.5">
              <ProgressBar label={score.label} value={score.score} showValue />
              <p className="mt-2 text-xs text-brand-900/65">{score.note}</p>
            </div>
          ))}
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-2">
        <section className="rounded-xl border border-emerald-100 bg-emerald-50/40 p-4">
          <h5 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-800">
            <Lightbulb className="h-3.5 w-3.5" />
            Strengths
          </h5>
          {report.strengths.length ? (
            <ul className="space-y-1.5 text-sm text-brand-900/80">
              {report.strengths.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs italic text-brand-900/50">No strengths recorded.</p>
          )}
        </section>

        <section className="rounded-xl border border-amber-100 bg-amber-50/40 p-4">
          <h5 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-800">
            <AlertTriangle className="h-3.5 w-3.5" />
            Areas for improvement
          </h5>
          {report.improvements.length ? (
            <ul className="space-y-1.5 text-sm text-brand-900/80">
              {report.improvements.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs italic text-brand-900/50">No improvement areas recorded.</p>
          )}
        </section>
      </div>

      <section className="rounded-xl border border-brand-100 bg-surface-subtle p-4">
        <h5 className="mb-1.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-brand-900/60">
          <MessageSquareText className="h-3.5 w-3.5 text-brand-600" />
          Technical feedback
        </h5>
        <p className="text-sm leading-relaxed text-brand-900/80">
          {report.technicalFeedback || 'No technical feedback recorded.'}
        </p>
      </section>

      <section>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h5 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-brand-900/60">
            <TestTube2 className="h-3.5 w-3.5 text-brand-600" />
            Test results
          </h5>
          <div className="flex flex-wrap gap-1.5 text-[11px] font-semibold">
            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-emerald-800">{count('Passed')} passed</span>
            <span className="rounded-full bg-rose-50 px-2 py-0.5 text-rose-800">{count('Failed')} failed</span>
            <span className="rounded-full bg-amber-50 px-2 py-0.5 text-amber-800">{count('Warning')} warning</span>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-700">{count('Skipped')} skipped</span>
          </div>
        </div>
        {report.testResults.length === 0 ? (
          <p className="rounded-xl border border-dashed border-brand-200 p-4 text-sm text-brand-900/60">
            No test results were generated for this submission.
          </p>
        ) : (
          <ul className="divide-y divide-brand-100 overflow-hidden rounded-xl border border-brand-100">
            {report.testResults.map((test) => (
              <li key={test.id} className="flex flex-col gap-1.5 bg-white p-3.5 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-brand-900">{test.name}</p>
                  <p className="mt-0.5 text-xs text-brand-900/65">{test.details}</p>
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <span className="text-[11px] font-medium text-brand-900/50">{test.category}</span>
                  <StatusBadge status={test.status} />
                </div>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-2 text-[11px] text-brand-900/45">
          Test results are simulated in this demo and reflect the submitted archive metadata.
        </p>
      </section>

      {report.recruiterFeedback && (
        <section className="rounded-xl border border-brand-100 bg-brand-50/40 p-4">
          <h5 className="mb-1.5 text-xs font-bold uppercase tracking-wider text-brand-900/60">
            Recruiter feedback
          </h5>
          <p className="text-sm text-brand-900/80">{report.recruiterFeedback}</p>
        </section>
      )}
    </div>
  );
}
