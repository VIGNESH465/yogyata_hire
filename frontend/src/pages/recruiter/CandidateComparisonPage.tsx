import { useCallback, useEffect, useState } from 'react';
import { jobService } from '../../services/jobService';
import { applicationService } from '../../services/applicationService';
import { hiringService } from '../../services/hiringService';
import type { ApplicationResponse, CandidateReviewPacketResponse, JobResponse } from '../../types/api';
import { PageHeader } from '../../components/common/PageHeader';
import { LoadingState } from '../../components/common/LoadingState';
import { ErrorState } from '../../components/common/ErrorState';
import { EmptyState } from '../../components/common/EmptyState';
import { StatusBadge } from '../../components/common/StatusBadge';

export function CandidateComparisonPage() {
  const [jobs, setJobs] = useState<JobResponse[]>([]);
  const [jobId, setJobId] = useState('');
  const [applicants, setApplicants] = useState<ApplicationResponse[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [packets, setPackets] = useState<CandidateReviewPacketResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadJobs = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await jobService.listMyJobs({ page_size: 50 });
      setJobs(res.items);
      if (res.items[0]) setJobId(res.items[0].id);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadJobs();
  }, [loadJobs]);

  useEffect(() => {
    if (!jobId) return;
    applicationService.listJobApplicants(jobId, { page_size: 50 }).then((res) => {
      setApplicants(res.items);
      setSelected(res.items.slice(0, 3).map((a) => a.id));
    });
  }, [jobId]);

  useEffect(() => {
    if (selected.length === 0) {
      setPackets([]);
      return;
    }
    Promise.all(selected.map((id) => hiringService.getReviewPacket(id).catch(() => null))).then((rows) => {
      setPackets(rows.filter((x): x is CandidateReviewPacketResponse => x !== null));
    });
  }, [selected]);

  if (loading) return <LoadingState label="Loading candidates..." />;
  if (error) return <ErrorState message={error} onRetry={loadJobs} />;

  return (
    <div className="space-y-6">
      <PageHeader title="Candidate Comparison" subtitle="Compare up to three applicants side by side using real backend review packets." />

      <div className="yg-card space-y-3 p-4">
        <select className="input max-w-md" value={jobId} onChange={(e) => setJobId(e.target.value)}>
          {jobs.map((j) => <option key={j.id} value={j.id}>{j.title}</option>)}
        </select>
        <div className="flex flex-wrap gap-2">
          {applicants.map((a) => {
            const active = selected.includes(a.id);
            return (
              <button
                key={a.id}
                type="button"
                onClick={() =>
                  setSelected((prev) =>
                    active ? prev.filter((x) => x !== a.id) : prev.length < 3 ? [...prev, a.id] : [...prev.slice(1), a.id],
                  )
                }
                className={`rounded-full border px-3 py-1 text-xs font-semibold ${active ? 'border-brand-600 bg-brand-600 text-white' : 'border-brand-200 bg-white text-brand-900'}`}
              >
                {a.candidate_name ?? a.candidate_email}
              </button>
            );
          })}
        </div>
      </div>

      {packets.length === 0 ? (
        <EmptyState title="No candidates selected" description="Select applicants above to compare their real backend data." />
      ) : (
        <div className="yg-card overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead className="border-b border-brand-100 bg-brand-50/60">
              <tr>
                <th className="px-4 py-3 text-xs font-bold uppercase text-brand-900/60">Metric</th>
                {packets.map((p) => <th key={p.application_id} className="px-4 py-3 font-bold text-brand-900">{p.candidate_name}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-100">
              <tr>
                <td className="px-4 py-3 font-semibold">Status</td>
                {packets.map((p) => <td key={p.application_id} className="px-4 py-3"><StatusBadge status={p.application_status} /></td>)}
              </tr>
              <tr>
                <td className="px-4 py-3 font-semibold">Latest Screening</td>
                {packets.map((p) => {
                  const s = p.screenings.find((x) => x.status === 'completed');
                  return <td key={p.application_id} className="px-4 py-3">{s?.overall_score != null ? `${s.overall_score}/100` : '—'}</td>;
                })}
              </tr>
              <tr>
                <td className="px-4 py-3 font-semibold">Assessment Score</td>
                {packets.map((p) => {
                  const a = p.assessment_summaries.find((x) => x.percentage != null);
                  return <td key={p.application_id} className="px-4 py-3">{a?.percentage != null ? `${a.percentage.toFixed(1)}%` : '—'}</td>;
                })}
              </tr>
              <tr>
                <td className="px-4 py-3 font-semibold">Project Evaluation</td>
                {packets.map((p) => {
                  const ev = p.project_evaluations.find((x) => x.overall_score != null);
                  return <td key={p.application_id} className="px-4 py-3">{ev?.overall_score != null ? `${ev.overall_score}/100` : '—'}</td>;
                })}
              </tr>
              <tr>
                <td className="px-4 py-3 font-semibold">Skills</td>
                {packets.map((p) => <td key={p.application_id} className="px-4 py-3 text-xs">{p.candidate_profile?.skills.map((s) => s.name).join(', ') || '—'}</td>)}
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
