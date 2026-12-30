import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Search } from 'lucide-react';
import { jobService } from '../../services/jobService';
import type { EmploymentType, JobResponse } from '../../types/api';
import { PageHeader } from '../../components/common/PageHeader';
import { LoadingState } from '../../components/common/LoadingState';
import { ErrorState } from '../../components/common/ErrorState';
import { EmptyState } from '../../components/common/EmptyState';
import { formatDate } from '../../utils/format';

export function BrowseJobsPage() {
  const [jobs, setJobs] = useState<JobResponse[]>([]);
  const [search, setSearch] = useState('');
  const [employmentType, setEmploymentType] = useState<EmploymentType | ''>('');
  const [remoteOnly, setRemoteOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await jobService.listPublicJobs({
        search: search.trim() || undefined,
        employment_type: employmentType || undefined,
        is_remote: remoteOnly ? true : undefined,
        page_size: 50,
      });
      setJobs(res.items);
    } catch (err) {
      setError((err as Error).message || 'Could not load jobs.');
    } finally {
      setLoading(false);
    }
  }, [search, employmentType, remoteOnly]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-6">
      <PageHeader title="Browse Jobs" subtitle="Explore published opportunities directly from the Yogyata database." />

      <div className="yg-card flex flex-wrap items-center gap-3 p-4">
        <div className="relative min-w-[220px] flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-900/40" />
          <input
            className="input pl-9"
            placeholder="Search job title or skill..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          className="input w-48"
          value={employmentType}
          onChange={(e) => setEmploymentType(e.target.value as EmploymentType | '')}
        >
          <option value="">All types</option>
          <option value="full_time">Full-time</option>
          <option value="part_time">Part-time</option>
          <option value="internship">Internship</option>
          <option value="contract">Contract</option>
          <option value="freelance">Freelance</option>
        </select>
        <label className="inline-flex items-center gap-2 text-xs font-semibold text-brand-900">
          <input type="checkbox" checked={remoteOnly} onChange={(e) => setRemoteOnly(e.target.checked)} />
          Remote only
        </label>
      </div>

      {loading ? (
        <LoadingState label="Loading published jobs..." />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : jobs.length === 0 ? (
        <EmptyState title="No jobs match your filters" description="Check back later or clear your search criteria." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {jobs.map((job) => (
            <article key={job.id} className="yg-card flex flex-col justify-between p-6">
              <div>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="font-display text-lg font-extrabold text-brand-900">{job.title}</h3>
                    <p className="text-sm font-medium text-brand-700">{job.company_name ?? 'Employer'}</p>
                  </div>
                  <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-semibold capitalize text-brand-700">
                    {job.employment_type.replace('_', ' ')}
                  </span>
                </div>
                <p className="mt-2 flex items-center gap-1.5 text-xs text-brand-900/60">
                  <MapPin className="h-3.5 w-3.5" />
                  {job.location}{job.is_remote ? ' · Remote' : ''}
                  {job.application_deadline ? ` · Deadline: ${formatDate(job.application_deadline)}` : ''}
                </p>
                <p className="mt-3 line-clamp-2 text-sm text-brand-900/75">{job.description}</p>
                {job.required_skills.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {job.required_skills.slice(0, 6).map((s) => (
                      <span key={s} className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                        {s}
                      </span>
                    ))}
                  </div>
                )}
              </div>
              <div className="mt-5 flex items-center justify-between border-t border-brand-100 pt-4">
                <Link to={`/candidate/jobs/${job.id}`} className="link text-xs">View details</Link>
                <Link to={`/candidate/apply/${job.id}`} className="btn py-2 text-xs">Apply now</Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
