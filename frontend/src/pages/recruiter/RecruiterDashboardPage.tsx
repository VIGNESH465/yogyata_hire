import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Briefcase, Users, Gift, Sparkles, PlusCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { jobService } from '../../services/jobService';
import { applicationService } from '../../services/applicationService';
import { offerService } from '../../services/offerService';
import { hiringService } from '../../services/hiringService';
import type { ApplicationResponse, JobResponse } from '../../types/api';
import { PageHeader } from '../../components/common/PageHeader';
import { StatCard } from '../../components/common/StatCard';
import { StatusBadge } from '../../components/common/StatusBadge';
import { LoadingState } from '../../components/common/LoadingState';
import { ErrorState } from '../../components/common/ErrorState';
import { formatDate } from '../../utils/format';

export function RecruiterDashboardPage() {
  const { user } = useAuth();
  const [jobs, setJobs] = useState<JobResponse[]>([]);
  const [totalApplicants, setTotalApplicants] = useState(0);
  const [reportedCandidates, setReportedCandidates] = useState<ApplicationResponse[]>([]);
  const [offersCount, setOffersCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [j, off] = await Promise.all([
        jobService.listMyJobs({ page_size: 50 }),
        offerService.listRecruiter({ page_size: 1 }),
      ]);
      setJobs(j.items);
      setOffersCount(off.total);

      const [summaries, screenedLists] = await Promise.all([
        Promise.all(
          j.items.slice(0, 10).map((job) => hiringService.getPipelineSummary(job.id).catch(() => null)),
        ),
        Promise.all(
          j.items.slice(0, 10).map((job) =>
            applicationService.listJobApplicants(job.id, { screened_only: true, page_size: 20 }).catch(() => ({ items: [] })),
          ),
        ),
      ]);
      setTotalApplicants(summaries.reduce((acc, s) => acc + (s?.total_applications ?? 0), 0));
      setReportedCandidates(screenedLists.flatMap((res) => res.items));
    } catch (err) {
      setError((err as Error).message || 'Could not load recruiter dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) return <LoadingState label="Loading recruiter dashboard..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const publishedCount = jobs.filter((j) => j.status === 'published').length;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome, ${user?.name ?? 'Recruiter'}`}
        subtitle={`${user?.company ?? 'Organization'} · Post a job and track AI-selected candidate marks in My Jobs.`}
        actions={
          <Link to="/recruiter/jobs/create" className="btn text-xs">
            <PlusCircle className="h-4 w-4" />
            Post Job
          </Link>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total Jobs" value={jobs.length} icon={Briefcase} hint={`${publishedCount} published`} />
        <StatCard label="Total Applied" value={totalApplicants} icon={Users} hint="Count only until AI selects" />
        <StatCard label="AI Selected" value={reportedCandidates.length} icon={Sparkles} hint="View marks in My Jobs" />
        <StatCard label="Offers" value={offersCount} icon={Gift} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="yg-card p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-brand-900">Reported by AI screening</h2>
            <Link to="/recruiter/jobs" className="link text-xs">View marks in My Jobs</Link>
          </div>
          {reportedCandidates.length === 0 ? (
            <p className="text-sm text-brand-900/60">
              {totalApplicants > 0
                ? `${totalApplicants} candidate(s) have applied. Candidates appear here only once AI screening selects them.`
                : 'No AI-selected candidates yet.'}
            </p>
          ) : (
            <ul className="divide-y divide-brand-100">
              {reportedCandidates.slice(0, 6).map((app) => (
                <li key={app.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                  <div>
                    <Link to={`/recruiter/candidates/${app.id}`} className="font-bold text-brand-900 hover:text-brand-600">
                      {app.candidate_name ?? 'Candidate'}
                    </Link>
                    <p className="text-xs text-brand-900/60">
                      {app.job_title ?? 'Job'} · Applied {formatDate(app.applied_at)}
                    </p>
                  </div>
                  <StatusBadge status={app.status} />
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="yg-card p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-brand-900">Your job postings</h2>
            <Link to="/recruiter/jobs" className="link text-xs">Manage all</Link>
          </div>
          {jobs.length === 0 ? (
            <p className="text-sm text-brand-900/60">No jobs posted yet. Click Post Job to get started.</p>
          ) : (
            <ul className="divide-y divide-brand-100">
              {jobs.slice(0, 5).map((job) => (
                <li key={job.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                  <div>
                    <p className="font-bold text-brand-900">{job.title}</p>
                    <p className="text-xs text-brand-900/60">{job.location}{job.is_remote ? ' · Remote' : ''}</p>
                  </div>
                  <StatusBadge status={job.status} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
