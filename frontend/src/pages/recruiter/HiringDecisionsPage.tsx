import { useState, type FormEvent } from 'react';
import { CheckSquare, ShieldCheck } from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import { useToast } from '../../context/ToastContext';
import { DecisionOutcome } from '../../types';
import { PageHeader } from '../../components/common/PageHeader';
import { StatusBadge } from '../../components/common/StatusBadge';

export function HiringDecisionsPage() {
  const { applications, jobs, decisions, recordDecision } = useAppData();
  const { showToast } = useToast();
  const [appId, setAppId] = useState(applications[0]?.id ?? '');
  const [outcome, setOutcome] = useState<DecisionOutcome>('Shortlisted');
  const [reason, setReason] = useState('');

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
            <label className="mb-1 block text-xs font-semibold text-brand-900/75">Candidate</label>
            <select value={appId} onChange={(e) => setAppId(e.target.value)} className="input">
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
            <label className="mb-1 block text-xs font-semibold text-brand-900/75">Outcome</label>
            <select value={outcome} onChange={(e) => setOutcome(e.target.value as DecisionOutcome)} className="input">
              <option value="Shortlisted">Shortlist</option>
              <option value="Hold">Hold for review</option>
              <option value="Selected">Select candidate</option>
              <option value="Rejected">Reject</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-brand-900/75">Reasoning / note</label>
            <textarea
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="input resize-none"
              placeholder="Summarize evaluation evidence and rationale…"
            />
          </div>

          <button type="submit" className="btn w-full">Save Decision</button>
        </form>

        <section className="yg-card p-6 lg:col-span-7">
          <h3 className="mb-4 font-display text-base font-bold text-brand-900">Decision history</h3>
          <div className="space-y-3">
            {decisions.map((d) => (
              <article key={d.id} className="rounded-xl border border-brand-100 bg-brand-50/40 p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-bold text-brand-900">{d.candidateName}</p>
                    <p className="text-xs text-brand-900/60">{d.jobTitle} · By {d.decidedBy} on {d.decidedAt}</p>
                  </div>
                  <StatusBadge status={d.outcome} />
                </div>
                <p className="mt-2 text-sm text-brand-900/75">{d.reason}</p>
              </article>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
