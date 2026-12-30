import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, AlertCircle } from 'lucide-react';
import { jobService } from '../../services/jobService';
import { profileService } from '../../services/profileService';
import { applicationService } from '../../services/applicationService';
import type { JobResponse, ResumeResponse } from '../../types/api';
import { useToast } from '../../context/ToastContext';
import { LoadingState } from '../../components/common/LoadingState';
import { ErrorState } from '../../components/common/ErrorState';

export function ApplyJobPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [job, setJob] = useState<JobResponse | null>(null);
  const [resumes, setResumes] = useState<ResumeResponse[]>([]);
  const [selectedResumeId, setSelectedResumeId] = useState('');
  const [coverLetter, setCoverLetter] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    Promise.all([jobService.getJob(id), profileService.listResumes()])
      .then(([j, r]) => {
        setJob(j);
        setResumes(r);
        const primary = r.find((x) => x.is_primary) ?? r[0];
        if (primary) setSelectedResumeId(primary.id);
      })
      .catch((err) => setError((err as Error).message || 'Could not load application form.'))
      .finally(() => setLoading(false));
  }, [id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!job) return;
    setSubmitting(true);
    setError('');
    try {
      const app = await applicationService.apply({
        job_id: job.id,
        resume_id: selectedResumeId || undefined,
        cover_letter: coverLetter.trim() || undefined,
      });
      showToast('Application submitted', 'success', 'AI will evaluate your resume and update your status shortly.');
      navigate(`/candidate/applications/${app.id}`, { replace: true });
    } catch (err) {
      setError((err as Error).message || 'Could not submit application.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingState label="Preparing application..." />;
  if (!job) return <ErrorState message={error || 'Job not found.'} />;

  return (
    <div className="space-y-6">
      <Link to={`/candidate/jobs/${job.id}`} className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 hover:underline">
        <ArrowLeft className="h-4 w-4" /> Back to job details
      </Link>
      <form onSubmit={handleSubmit} className="yg-card max-w-2xl space-y-5 p-6">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-brand-900">Apply for {job.title}</h1>
          <p className="mt-1 text-sm text-brand-900/65">{job.company_name ?? 'Employer'} · {job.location}</p>
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-semibold text-brand-900">Attach resume</label>
          {resumes.length === 0 ? (
            <p className="rounded-xl bg-amber-50 p-3 text-xs text-amber-900">
              No resume uploaded yet. You can apply with your profile, or{' '}
              <Link to="/candidate/profile" className="underline font-semibold">upload a resume first</Link>.
            </p>
          ) : (
            <select
              className="input"
              value={selectedResumeId}
              onChange={(e) => setSelectedResumeId(e.target.value)}
            >
              {resumes.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.original_filename} {r.is_primary ? '(Primary)' : ''}
                </option>
              ))}
            </select>
          )}
        </div>

        <div>
          <label htmlFor="apply-cover" className="mb-1.5 block text-sm font-semibold text-brand-900">
            Cover letter (optional)
          </label>
          <textarea
            id="apply-cover"
            className="input min-h-32"
            placeholder="Share why you are a strong fit for this role..."
            value={coverLetter}
            onChange={(e) => setCoverLetter(e.target.value)}
          />
        </div>

        {error && (
          <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <button type="submit" disabled={submitting} className="btn">
          {submitting ? 'Submitting…' : 'Submit application'}
        </button>
      </form>
    </div>
  );
}
