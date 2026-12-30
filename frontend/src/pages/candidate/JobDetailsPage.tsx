import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, MapPin } from 'lucide-react';
import { jobService } from '../../services/jobService';
import type { JobResponse } from '../../types/api';
import { LoadingState } from '../../components/common/LoadingState';
import { ErrorState } from '../../components/common/ErrorState';
import { formatDate } from '../../utils/format';

export function JobDetailsPage() {
  const { id } = useParams();
  const [job, setJob] = useState<JobResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    jobService
      .getJob(id)
      .then(setJob)
      .catch((err) => setError((err as Error).message || 'Job not found.'))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <LoadingState label="Loading job details..." />;
  if (error || !job) return <ErrorState message={error || 'Job not found.'} />;

  return (
    <div className="space-y-6">
      <Link to="/candidate/jobs" className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 hover:underline">
        <ArrowLeft className="h-4 w-4" /> Back to jobs
      </Link>
      <div className="yg-card space-y-6 p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-4 border-b border-brand-100 pb-5 sm:flex-row sm:items-start">
          <div>
            <h1 className="font-display text-2xl font-extrabold text-brand-900">{job.title}</h1>
            <p className="mt-1 text-base font-semibold text-brand-700">{job.company_name ?? 'Employer'}</p>
            <p className="mt-2 flex flex-wrap items-center gap-2 text-xs text-brand-900/65">
              <MapPin className="h-3.5 w-3.5" /> {job.location}{job.is_remote ? ' (Remote)' : ''}
              <span>·</span>
              <span className="capitalize">{job.employment_type.replace('_', ' ')}</span>
              {job.application_deadline && <span>· Deadline {formatDate(job.application_deadline)}</span>}
              {job.salary_min != null && (
                <span>
                  · {job.salary_currency} {job.salary_min.toLocaleString()}
                  {job.salary_max != null ? ` – ${job.salary_max.toLocaleString()}` : ''}
                </span>
              )}
            </p>
          </div>
          {job.status === 'published' && (
            <Link to={`/candidate/apply/${job.id}`} className="btn shrink-0">
              Apply for this role
            </Link>
          )}
        </div>

        <section>
          <h2 className="font-display text-base font-bold text-brand-900">Description</h2>
          <p className="mt-2 whitespace-pre-line text-sm text-brand-900/80">{job.description}</p>
        </section>

        {job.responsibilities && (
          <section>
            <h2 className="font-display text-base font-bold text-brand-900">Responsibilities</h2>
            <p className="mt-2 whitespace-pre-line text-sm text-brand-900/80">{job.responsibilities}</p>
          </section>
        )}

        {job.requirements && (
          <section>
            <h2 className="font-display text-base font-bold text-brand-900">Requirements</h2>
            <p className="mt-2 whitespace-pre-line text-sm text-brand-900/80">{job.requirements}</p>
          </section>
        )}

        {job.required_skills.length > 0 && (
          <section>
            <h2 className="font-display text-base font-bold text-brand-900">Required skills</h2>
            <div className="mt-2 flex flex-wrap gap-2">
              {job.required_skills.map((s) => (
                <span key={s} className="rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700">{s}</span>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
