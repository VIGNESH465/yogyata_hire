import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Briefcase,
  CheckCircle2,
  FileText,
  Lightbulb,
  Loader2,
  Sparkles,
  Upload,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { applicationService } from '../../services/applicationService';
import { jobService } from '../../services/jobService';
import { pipelineService } from '../../services/pipelineService';
import { profileService } from '../../services/profileService';
import type { ApplicationResponse, JobResponse, ResumeResponse } from '../../types/api';
import type { PipelineATSCheckResponse } from '../../types/pipeline';
import { PageHeader } from '../../components/common/PageHeader';
import { StatCard } from '../../components/common/StatCard';
import { StatusBadge } from '../../components/common/StatusBadge';
import { LoadingState } from '../../components/common/LoadingState';
import { ErrorState } from '../../components/common/ErrorState';
import { formatDate } from '../../utils/format';

export function CandidateDashboardPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [apps, setApps] = useState<ApplicationResponse[]>([]);
  const [resumes, setResumes] = useState<ResumeResponse[]>([]);
  const [jobs, setJobs] = useState<JobResponse[]>([]);
  const [selectedResumeId, setSelectedResumeId] = useState('');
  const [selectedJobId, setSelectedJobId] = useState('');
  const [atsResult, setAtsResult] = useState<PipelineATSCheckResponse | null>(null);
  const [checkingAts, setCheckingAts] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [a, r, j] = await Promise.all([
        applicationService.listMyApplications({ page_size: 50 }),
        profileService.listResumes().catch(() => [] as ResumeResponse[]),
        jobService.listPublicJobs({ page_size: 50 }).catch(() => ({ items: [] as JobResponse[] })),
      ]);
      setApps(a.items);
      setResumes(r);
      setJobs(j.items);
      const primary = r.find((x) => x.is_primary) ?? r[0];
      if (primary) setSelectedResumeId((prev) => prev || primary.id);
    } catch (err) {
      setError((err as Error).message || 'Could not load dashboard data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleUploadResume = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    try {
      const uploaded = await profileService.uploadResume(file, true);
      setResumes((prev) => [uploaded, ...prev]);
      setSelectedResumeId(uploaded.id);
      showToast('Resume uploaded', 'success', uploaded.original_filename);
    } catch (err) {
      showToast((err as Error).message || 'Could not upload resume.', 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleRunATS = async () => {
    setCheckingAts(true);
    try {
      const res = await pipelineService.checkResumeATS({
        resume_id: selectedResumeId || undefined,
        job_id: selectedJobId || undefined,
      });
      setAtsResult(res);
      showToast('ATS check complete', 'success', `Your ATS score is ${res.ats_score.toFixed(0)}/100`);
    } catch (err) {
      showToast((err as Error).message || 'Could not run ATS check.', 'error');
    } finally {
      setCheckingAts(false);
    }
  };

  if (loading) return <LoadingState label="Loading your dashboard..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const scoreColor =
    (atsResult?.ats_score ?? 0) >= 80
      ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
      : (atsResult?.ats_score ?? 0) >= 60
        ? 'text-amber-700 bg-amber-50 border-amber-200'
        : 'text-rose-700 bg-rose-50 border-rose-200';

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome ${user?.name ?? 'Candidate'}`}
        subtitle="Check your resume with our ATS scanner, improve it, and track every application in one place."
        actions={
          <Link to="/candidate/jobs" className="btn text-xs">
            <Briefcase className="h-4 w-4" />
            Explore Jobs
          </Link>
        }
      />

      {/* Number of Applications Applied */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard label="Applications Applied" value={apps.length} icon={FileText} />
        <StatCard label="Resumes Uploaded" value={resumes.length} icon={Upload} />
        <StatCard label="Currently Hiring Roles" value={jobs.length} icon={Briefcase} />
      </div>

      {/* Check your Resume with ATS and Improve */}
      <section className="yg-card space-y-5 p-6">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-brand-100 pb-4">
          <div>
            <h2 className="flex items-center gap-2 font-display text-xl font-extrabold text-brand-900">
              <Sparkles className="h-5 w-5 text-brand-600" />
              Check your Resume with this ATS and improve
            </h2>
            <p className="mt-1 text-sm text-brand-900/65">
              Upload or select your resume, optionally pick a target role, and get an instant ATS score with keyword &amp; formatting improvements.
            </p>
          </div>
          <label className="btn-secondary cursor-pointer py-2 text-xs">
            <Upload className="h-4 w-4" />
            {uploading ? 'Uploading…' : 'Upload New Resume'}
            <input
              type="file"
              accept=".pdf,.docx,.txt"
              className="sr-only"
              disabled={uploading}
              onChange={(e) => void handleUploadResume(e.target.files?.[0])}
            />
          </label>
        </div>

        <div className="grid gap-3 md:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-brand-900">Select resume</label>
            <select
              className="input text-sm"
              value={selectedResumeId}
              onChange={(e) => setSelectedResumeId(e.target.value)}
            >
              {resumes.length === 0 ? (
                <option value="">No resume uploaded yet</option>
              ) : (
                resumes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.original_filename} {r.is_primary ? '(Primary)' : ''}
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-brand-900">Target job role (optional)</label>
            <select
              className="input text-sm"
              value={selectedJobId}
              onChange={(e) => setSelectedJobId(e.target.value)}
            >
              <option value="">General ATS Best Practices</option>
              {jobs.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.title} — {j.company_name ?? 'Employer'}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-end">
            <button
              type="button"
              disabled={checkingAts}
              onClick={() => void handleRunATS()}
              className="btn w-full justify-center py-2.5 text-sm"
            >
              {checkingAts ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Analyzing Resume…
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  Check ATS Score
                </>
              )}
            </button>
          </div>
        </div>

        {atsResult && (
          <div className="space-y-4 border-t border-brand-100 pt-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className={`inline-flex items-center gap-3 rounded-2xl border px-5 py-3 ${scoreColor}`}>
                <span className="font-display text-3xl font-extrabold">{atsResult.ats_score.toFixed(0)}</span>
                <div className="text-xs">
                  <p className="font-bold uppercase">ATS Score / 100</p>
                  <p>{atsResult.word_count} words analyzed{atsResult.resume_filename ? ` · ${atsResult.resume_filename}` : ''}</p>
                </div>
              </div>
              <div className="flex-1 text-sm text-brand-900/75">
                {atsResult.ats_score >= 80
                  ? 'Strong ATS compatibility! You are well-prepared for screening.'
                  : atsResult.ats_score >= 60
                    ? 'Good base — apply the tips below to push your score above 80.'
                    : 'Your resume needs improvements to reliably clear the 60/100 screening cutoff.'}
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
                <p className="mb-2 text-xs font-bold uppercase text-emerald-800">
                  Matched Keywords ({atsResult.matched_keywords.length})
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {atsResult.matched_keywords.length === 0 ? (
                    <span className="text-xs text-emerald-800/70">No target keywords detected yet</span>
                  ) : (
                    atsResult.matched_keywords.map((kw) => (
                      <span key={kw} className="rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                        {kw}
                      </span>
                    ))
                  )}
                </div>
              </div>
              <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4">
                <p className="mb-2 text-xs font-bold uppercase text-amber-800">
                  Missing Keywords ({atsResult.missing_keywords.length})
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {atsResult.missing_keywords.length === 0 ? (
                    <span className="text-xs text-amber-800/70">All target keywords present!</span>
                  ) : (
                    atsResult.missing_keywords.map((kw) => (
                      <span key={kw} className="rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                        {kw}
                      </span>
                    ))
                  )}
                </div>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {atsResult.section_checks.map((c) => (
                <div
                  key={c.label}
                  className={`rounded-xl border p-3 text-xs ${
                    c.passed ? 'border-emerald-200 bg-emerald-50/30' : 'border-rose-200 bg-rose-50/30'
                  }`}
                >
                  <p className="flex items-center gap-1.5 font-bold text-brand-900">
                    {c.passed ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                    ) : (
                      <XCircle className="h-4 w-4 shrink-0 text-rose-500" />
                    )}
                    {c.label}
                  </p>
                  <p className="mt-1 text-brand-900/70">{c.detail}</p>
                </div>
              ))}
            </div>

            <div className="rounded-xl border border-brand-200 bg-brand-50/60 p-4">
              <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase text-brand-900">
                <Lightbulb className="h-4 w-4 text-amber-500" />
                How to improve your resume
              </h3>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-brand-900/80">
                {atsResult.improvements.map((tip, idx) => (
                  <li key={idx}>{tip}</li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </section>

      {/* Recent Applications */}
      <section className="yg-card p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-brand-900">
            My Applications ({apps.length})
          </h2>
          <Link to="/candidate/applications" className="link text-xs">Open My Application</Link>
        </div>
        {apps.length === 0 ? (
          <p className="text-sm text-brand-900/60">
            You have not applied for any jobs yet. Visit{' '}
            <Link to="/candidate/jobs" className="link">Explore Jobs</Link> to apply.
          </p>
        ) : (
          <ul className="divide-y divide-brand-100">
            {apps.slice(0, 5).map((app) => (
              <li key={app.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                <div className="min-w-0">
                  <Link to={`/candidate/applications/${app.id}`} className="font-bold text-brand-900 hover:text-brand-600">
                    {app.job_title ?? 'Job'}
                  </Link>
                  <p className="text-xs text-brand-900/60">
                    {app.company_name ?? 'Company'} · Applied {formatDate(app.applied_at)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={app.status} />
                  <Link to={`/candidate/applications/${app.id}`} className="btn-secondary py-1 text-xs">
                    Continue
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
