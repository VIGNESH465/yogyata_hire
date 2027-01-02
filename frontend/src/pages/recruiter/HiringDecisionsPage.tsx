import { useCallback, useEffect, useState } from 'react';
import { jobService } from '../../services/jobService';
import { applicationService } from '../../services/applicationService';
import { hiringService } from '../../services/hiringService';
import type { ApplicationResponse, HiringDecisionResponse, HiringDecisionType, JobResponse } from '../../types/api';
import { useToast } from '../../context/ToastContext';
import { PageHeader } from '../../components/common/PageHeader';
import { LoadingState } from '../../components/common/LoadingState';
import { ErrorState } from '../../components/common/ErrorState';
import { StatusBadge } from '../../components/common/StatusBadge';
import { formatDateTime } from '../../utils/format';

export function HiringDecisionsPage() {
  const { showToast } = useToast();
  const [jobs, setJobs] = useState<JobResponse[]>([]);
  const [jobId, setJobId] = useState('');
  const [applicants, setApplicants] = useState<ApplicationResponse[]>([]);
  const [decisions, setDecisions] = useState<HiringDecisionResponse[]>([]);
  const [form, setForm] = useState({
    application_id: '',
    decision: 'shortlist' as HiringDecisionType,
    reason: '',
    feedback: '',
    internal_notes: '',
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadJobs = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await jobService.listMyJobs({ page_size: 50 });
      setJobs(res.items);
      if (res.items[0] && !jobId) setJobId(res.items[0].id);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [jobId]);

  const loadJobData = useCallback(async (id: string) => {
    if (!id) return;
    const [aRes, dRes] = await Promise.all([
      applicationService.listJobApplicants(id, { page_size: 50 }),
      hiringService.listJobDecisions(id, { page_size: 50 }),
    ]);
    setApplicants(aRes.items);
    setDecisions(dRes.items);
    setForm((p) => ({ ...p, application_id: aRes.items[0]?.id ?? '' }));
  }, []);

  useEffect(() => {
    void loadJobs();
  }, [loadJobs]);

  useEffect(() => {
    void loadJobData(jobId);
  }, [jobId, loadJobData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.application_id) return;
    try {
      await hiringService.recordDecision(form.application_id, {
        decision: form.decision,
        reason: form.reason || undefined,
        feedback: form.feedback || undefined,
        internal_notes: form.internal_notes || undefined,
      });
      setForm((p) => ({ ...p, reason: '', feedback: '', internal_notes: '' }));
      showToast('Hiring decision recorded', 'success');
      await loadJobData(jobId);
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  if (loading) return <LoadingState label="Loading hiring decisions..." />;
  if (error) return <ErrorState message={error} onRetry={loadJobs} />;

  return (
    <div className="space-y-6">
      <PageHeader title="Hiring Decisions" subtitle="Record and review final hiring decisions for each candidate." />

      <form onSubmit={handleSubmit} className="yg-card space-y-4 p-6">
        <div className="grid gap-3 sm:grid-cols-3">
          <select className="input" value={jobId} onChange={(e) => setJobId(e.target.value)}>
            {jobs.map((j) => <option key={j.id} value={j.id}>{j.title}</option>)}
          </select>
          <select required className="input" value={form.application_id} onChange={(e) => setForm({ ...form, application_id: e.target.value })}>
            {applicants.map((a) => <option key={a.id} value={a.id}>{a.candidate_name ?? a.candidate_email}</option>)}
          </select>
          <select className="input" value={form.decision} onChange={(e) => setForm({ ...form, decision: e.target.value as HiringDecisionType })}>
            <option value="shortlist">Shortlist</option>
            <option value="move_to_assessment">Move to Assessment</option>
            <option value="move_to_project">Move to Project</option>
            <option value="hold">Hold</option>
            <option value="select">Select</option>
            <option value="reject">Reject</option>
          </select>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <input className="input" placeholder="Internal reason (recruiter only)" value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} />
          <input className="input" placeholder="Candidate-safe feedback (optional)" value={form.feedback} onChange={(e) => setForm({ ...form, feedback: e.target.value })} />
        </div>
        <button type="submit" disabled={!form.application_id} className="btn text-xs">
          Record decision
        </button>
      </form>

      <div className="yg-card divide-y divide-brand-100">
        {decisions.length === 0 ? (
          <p className="p-6 text-sm text-brand-900/60">No decisions recorded for this job yet.</p>
        ) : (
          decisions.map((d) => (
            <div key={d.id} className="flex flex-wrap items-start justify-between gap-2 p-5 text-sm">
              <div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={d.decision} />
                  <span className="text-xs text-brand-900/55">{formatDateTime(d.created_at)}</span>
                </div>
                {d.reason && <p className="mt-1 text-xs text-brand-900/80"><strong>Reason:</strong> {d.reason}</p>}
                {d.feedback && <p className="mt-0.5 text-xs text-brand-900/70"><strong>Candidate feedback:</strong> {d.feedback}</p>}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
