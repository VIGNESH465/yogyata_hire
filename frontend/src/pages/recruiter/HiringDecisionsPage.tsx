import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { CheckSquare, ShieldCheck, History, ArrowRight } from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import { useToast } from '../../context/ToastContext';
import { DecisionOutcome } from '../../types';
import { PageHeader } from '../../components/common/PageHeader';
import { StatusBadge } from '../../components/common/StatusBadge';
import { FilterSelect } from '../../components/common/FilterSelect';
import { formatDateTime } from '../../utils/format';

export function HiringDecisionsPage() {
  const { applications, jobs, decisions, recordDecision } = useAppData();
  const { showToast } = useToast();
  const [appId, setAppId] = useState(applications[0]?.id ?? '');
  const [outcome, setOutcome] = useState<DecisionOutcome>('Shortlisted');
  const [reason, setReason] = useState('');
  const [outcomeFilter, setOutcomeFilter] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!appId || !reason.trim()) {
      showToast('Provide decision reasoning', 'error', 'Add a concise note explaining your decision.');
      return;
    }
    recordDecision(appId, outcome, reason.trim());
    showToast('Hiring decision saved', 'success', `Candidate marked as ${outcome}.`);
    setReason('');
  };

  const sortedHistory = [...decisions]
    .filter((d) => !outcomeFilter || d.outcome === outcomeFilter)
    .sort((a, b) => new Date(b.decidedAt).getTime() - new Date(a.decidedAt).getTime());

  return (
    <div className="space-y-6">
      <PageHeader
        title="Hiring Decisions"
        subtitle="Record shortlist, hold, selection, or rejection decisions with clear reasoning."
      />

      <div className="flex items-start gap-3 rounded-2xl border border-brand-200 bg-brand-50/70 p-4 text-sm text-brand-900/80">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-brand-600" />
        <p>
          Final hiring decisions are strictly human-led. Every decision recorded here updates the candidate application stage and appends an audit trail entry.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <form onSubmit={handleSubmit} className="yg-card space-y-4 p-6 lg:col-span-5">
          <h3 className="flex items-center gap-2 font-display text-base font-bold text-brand-900">
            <CheckSquare className="h-4 w-4 text-brand-600" />
            Record a decision
          </h3>

          <div>
            <label htmlFor="decision-candidate" className="mb-1 block text-xs font-semibold text-brand-900/75">
              Candidate
            </label>
            <select id="decision-candidate" value={appId} onChange={(e) => setAppId(e.target.value)} className="input">
              {applications.map((a) => {
                const job = jobs.find((j) => j.id === a.jobId);
                return (
                  <option key={a.id} value={a.id}>
                    {a.candidateName} — {job?.title ?? 'Role'} ({a.stage})
                  </option>
                );
              })}
            </select>
          </div>

          <div>
            <label htmlFor="decision-outcome" className="mb-1 block text-xs font-semibold text-brand-900/75">
              Outcome
            </label>
            <select
              id="decision-outcome"
              value={outcome}
              onChange={(e) => setOutcome(e.target.value as DecisionOutcome)}
              className="input"
            >
              <option value="Shortlisted">Shortlist</option>
              <option value="Hold">Hold for review</option>
              <option value="Selected">Select candidate</option>
              <option value="Rejected">Reject</option>
            </select>
          </div>

          <div>
            <label htmlFor="decision-reason" className="mb-1 block text-xs font-semibold text-brand-900/75">
              Reasoning / note
            </label>
            <textarea
              id="decision-reason"
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="input resize-none"
              placeholder="Summarize evaluation evidence and rationale…"
            />
            <p className="mt-1 text-[11px] text-brand-900/50">Required. Shown in the decision history and on the candidate profile.</p>
          </div>

          <button type="submit" className="btn w-full">
            Save Decision
          </button>
        </form>

        <section className="yg-card p-6 lg:col-span-7">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h3 className="flex items-center gap-2 font-display text-base font-bold text-brand-900">
              <History className="h-4 w-4 text-brand-600" />
              Decision history
              <span className="rounded-full bg-brand-50 px-2 py-0.5 text-xs font-bold text-brand-700">
                {sortedHistory.length}
              </span>
            </h3>
            <FilterSelect
              label="All outcomes"
              value={outcomeFilter}
              onChange={setOutcomeFilter}
              options={['Shortlisted', 'Hold', 'Selected', 'Rejected']}
              className="sm:w-40"
            />
          </div>

          {sortedHistory.length === 0 ? (
            <p className="rounded-xl border border-dashed border-brand-200 p-6 text-center text-sm text-brand-900/60">
              {outcomeFilter
                ? 'No decisions match this outcome filter.'
                : 'No decisions recorded yet. Use the form to record your first decision.'}
            </p>
          ) : (
            <ol className="relative space-y-4 border-l-2 border-brand-100 pl-5">
              {sortedHistory.map((d) => {
                const nextStage = d.outcome === 'Hold' ? d.previousStage : d.outcome;
                return (
                  <li key={d.id} className="relative">
                    <span
                      className="absolute -left-[1.7rem] top-1.5 h-3 w-3 rounded-full border-2 border-white bg-brand-500 shadow"
                      aria-hidden="true"
                    />
                    <article className="rounded-xl border border-brand-100 bg-brand-50/40 p-4">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <Link
                            to={`/recruiter/candidates/${d.applicationId}`}
                            className="font-bold text-brand-900 hover:text-brand-600 hover:underline"
                          >
                            {d.candidateName}
                          </Link>
                          <p className="text-xs text-brand-900/60">{d.jobTitle}</p>
                        </div>
                        <StatusBadge status={d.outcome} />
                      </div>

                      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs font-semibold text-brand-900/70">
                        <StatusBadge status={d.previousStage} />
                        <ArrowRight className="h-3.5 w-3.5 text-brand-400" aria-label="changed stage to" />
                        <StatusBadge status={nextStage} />
                        {d.outcome === 'Hold' && (
                          <span className="text-[11px] font-medium text-brand-900/50">Stage unchanged</span>
                        )}
                      </div>

                      <p className="mt-2 text-sm text-brand-900/80">
                        <span className="font-semibold">Reason:</span> {d.reason}
                      </p>
                      <p className="mt-2 text-[11px] text-brand-900/50">
                        By {d.decidedBy} · {formatDateTime(d.decidedAt)}
                      </p>
                    </article>
                  </li>
                );
              })}
            </ol>
          )}
        </section>
      </div>
    </div>
  );
}
