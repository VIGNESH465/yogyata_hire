import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, AlertCircle, Upload } from 'lucide-react';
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
  const [uploadingResume, setUploadingResume] = useState(false);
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

  const handleResumeUpload = async (file: File | undefined) => {
    if (!file) return;
    setUploadingResume(true);
    setError('');
    try {
      const uploaded = await profileService.uploadResume(file, true);
      setResumes((prev) => [uploaded, ...prev]);
      setSelectedResumeId(uploaded.id);
      showToast('Resume uploaded', 'success', uploaded.original_filename);
    } catch (err) {
      setError((err as Error).message || 'Could not upload resume.');
    } finally {
      setUploadingResume(false);
    }
  };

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
      showToast(
        'Application submitted',
        'success',
        'Resume screening started (no fullscreen needed). Pass criteria (60/100) to enter the interview.',
      );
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

        <div className="space-y-3">
          <label className="block text-sm font-semibold text-brand-900">Upload or select resume (PDF, DOCX, or TXT)</label>
          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-brand-200 bg-brand-50/40 px-4 py-3 text-xs font-semibold text-brand-700 hover:bg-brand-50">
            <Upload className="h-4 w-4" />
            {uploadingResume ? 'Uploading resume…' : 'Upload a new resume file'}
            <input
              type="file"
              accept=".pdf,.docx,.txt"
              className="sr-only"
              disabled={uploadingResume}
              onChange={(e) => void handleResumeUpload(e.target.files?.[0])}
            />
          </label>
          {resumes.length === 0 ? (
            <p className="rounded-xl bg-amber-50 p-3 text-xs text-amber-900">
              No resume uploaded yet. Upload your resume above so AI can screen it for the 60/100 eligibility check and prepare your personalized questions.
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
