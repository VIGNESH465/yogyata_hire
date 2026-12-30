import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, Users } from 'lucide-react';
import { jobService } from '../../services/jobService';
import { applicationService } from '../../services/applicationService';
import { hiringService } from '../../services/hiringService';
import type { ApplicationResponse, JobResponse } from '../../types/api';
import { PageHeader } from '../../components/common/PageHeader';
import { LoadingState } from '../../components/common/LoadingState';
import { ErrorState } from '../../components/common/ErrorState';
import { EmptyState } from '../../components/common/EmptyState';
import { StatusBadge } from '../../components/common/StatusBadge';
import { formatDate } from '../../utils/format';

export function ApplicantManagementPage() {
  const [jobs, setJobs] = useState<JobResponse[]>([]);
  const [selectedJobId, setSelectedJobId] = useState('');
  const [applicants, setApplicants] = useState<ApplicationResponse[]>([]);
  const [totalApplied, setTotalApplied] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadJobs = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await jobService.listMyJobs({ page_size: 50 });
      setJobs(res.items);
      if (res.items[0] && !selectedJobId) setSelectedJobId(res.items[0].id);
    } catch (err) {
      setError((err as Error).message || 'Could not load jobs.');
    } finally {
      setLoading(false);
    }
  }, [selectedJobId]);

  useEffect(() => {
    void loadJobs();
  }, [loadJobs]);

  useEffect(() => {
    if (!selectedJobId) {
      setApplicants([]);
      setTotalApplied(0);
      return;
    }
    Promise.all([
      applicationService.listJobApplicants(selectedJobId, { screened_only: true, page_size: 100 }),
      hiringService.getPipelineSummary(selectedJobId).catch(() => null),
    ])
      .then(([res, summary]) => {
        setApplicants(res.items);
        setTotalApplied(summary?.total_applications ?? res.total);
      })
      .catch((err) => setError((err as Error).message));
  }, [selectedJobId]);

  if (loading) return <LoadingState label="Loading applicants..." />;
  if (error) return <ErrorState message={error} onRetry={loadJobs} />;

  const awaitingCount = Math.max(0, totalApplied - applicants.length);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Applicants"
        subtitle="Only candidates selected by AI resume screening are shown in detail. Others appear as a total applied count only."
      />

      <div className="yg-card flex flex-wrap items-center justify-between gap-4 p-4">
        <select
          className="input max-w-md"
          value={selectedJobId}
          onChange={(e) => setSelectedJobId(e.target.value)}
        >
          {jobs.length === 0 && <option value="">No jobs found</option>}
          {jobs.map((j) => (
            <option key={j.id} value={j.id}>{j.title} ({j.status})</option>
          ))}
        </select>

        {selectedJobId && (
          <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1.5 text-brand-800">
              <Users className="h-3.5 w-3.5" /> Total Applied: {totalApplied}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-emerald-800">
              <Sparkles className="h-3.5 w-3.5" /> AI Selected (Reported): {applicants.length}
            </span>
            {awaitingCount > 0 && (
              <span className="rounded-full bg-amber-50 px-3 py-1.5 text-amber-800">
                Awaiting AI Selection: {awaitingCount}
              </span>
            )}
          </div>
        )}
      </div>

      {applicants.length === 0 ? (
        <EmptyState
          title="No AI-selected candidates yet"
          description={
            totalApplied > 0
              ? `${totalApplied} candidate(s) have applied. They will appear here automatically once AI screening selects them.`
              : 'Candidates who apply and pass AI resume screening will appear here.'
          }
        />
      ) : (
        <div className="space-y-3">
          {applicants.map((app) => (
            <article key={app.id} className="yg-card flex flex-wrap items-center justify-between gap-4 p-5">
              <div>
                <p className="font-display text-lg font-bold text-brand-900">{app.candidate_name ?? 'Candidate'}</p>
                <p className="text-xs text-brand-900/60">
                  {app.candidate_email ?? ''} · Applied {formatDate(app.applied_at)}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <StatusBadge status={app.status} />
                <Link to={`/recruiter/candidates/${app.id}`} className="btn-secondary py-1.5 text-xs">
                  Review packet
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
