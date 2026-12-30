import { useCallback, useEffect, useState } from 'react';
import { Sparkles, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { jobService } from '../../services/jobService';
import { applicationService } from '../../services/applicationService';
import { hiringService } from '../../services/hiringService';
import { screeningService } from '../../services/screeningService';
import type {
  ApplicationResponse,
  JobResponse,
  ResumeScreeningResponse,
  ScreeningConfigStatusResponse,
} from '../../types/api';
import { useToast } from '../../context/ToastContext';
import { PageHeader } from '../../components/common/PageHeader';
import { LoadingState } from '../../components/common/LoadingState';
import { ErrorState } from '../../components/common/ErrorState';
import { StatusBadge } from '../../components/common/StatusBadge';
import { ProgressBar } from '../../components/ui/ProgressBar';
import { formatDateTime } from '../../utils/format';

export function AIResumeScreeningPage() {
  const { showToast } = useToast();
  const [provider, setProvider] = useState<ScreeningConfigStatusResponse | null>(null);
  const [jobs, setJobs] = useState<JobResponse[]>([]);
  const [jobId, setJobId] = useState('');
  const [applicants, setApplicants] = useState<ApplicationResponse[]>([]);
  const [totalApplied, setTotalApplied] = useState(0);
  const [reports, setReports] = useState<ResumeScreeningResponse[]>([]);
  const [busyAppId, setBusyAppId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadBase = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [statusRes, jobRes] = await Promise.all([
        screeningService.getProviderStatus(),
        jobService.listMyJobs({ page_size: 50 }),
      ]);
      setProvider(statusRes);
      setJobs(jobRes.items);
      if (jobRes.items[0] && !jobId) setJobId(jobRes.items[0].id);
    } catch (err) {
      setError((err as Error).message || 'Could not load screening data.');
    } finally {
      setLoading(false);
    }
  }, [jobId]);

  const loadJobData = useCallback(async (targetJobId: string) => {
    if (!targetJobId) return;
    try {
      const [appRes, repRes, summary] = await Promise.all([
        applicationService.listJobApplicants(targetJobId, { screened_only: true, page_size: 50 }),
        screeningService.listJobScreenings(targetJobId, { page_size: 50 }),
        hiringService.getPipelineSummary(targetJobId).catch(() => null),
      ]);
      setApplicants(appRes.items);
      setTotalApplied(summary?.total_applications ?? appRes.total);
      setReports(repRes.items);
    } catch (err) {
      setError((err as Error).message);
    }
  }, []);

  useEffect(() => {
    void loadBase();
  }, [loadBase]);

  useEffect(() => {
    void loadJobData(jobId);
  }, [jobId, loadJobData]);

  const handleRun = async (appId: string) => {
    setBusyAppId(appId);
    try {
      await screeningService.runScreening(appId);
      showToast('Screening completed', 'success');
      await loadJobData(jobId);
    } catch (err) {
      showToast((err as Error).message || 'Screening failed.', 'error');
      await loadJobData(jobId);
    } finally {
      setBusyAppId(null);
    }
  };

  if (loading) return <LoadingState label="Loading screening..." />;
  if (error) return <ErrorState message={error} onRetry={loadBase} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Resume Screening"
        subtitle="Trigger advisory resume screening via the configured backend provider and inspect persisted reports."
      />

      {provider && (
        <div
          className={`flex items-start gap-3 rounded-2xl border p-4 text-sm ${
            provider.configured
              ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
              : 'border-amber-200 bg-amber-50 text-amber-950'
          }`}
        >
          {provider.configured ? (
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
          ) : (
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          )}
          <div>
            <p className="font-bold">
              Provider: {provider.provider} ({provider.provider_type})
            </p>
            <p className="text-xs">{provider.message}</p>
          </div>
        </div>
      )}

      <div className="yg-card flex flex-wrap items-center justify-between gap-3 p-4">
        <select className="input max-w-md" value={jobId} onChange={(e) => setJobId(e.target.value)}>
          {jobs.length === 0 && <option value="">No jobs found</option>}
          {jobs.map((j) => <option key={j.id} value={j.id}>{j.title}</option>)}
        </select>
        {jobId && (
          <p className="text-xs font-semibold text-brand-900/75">
            Total Applied: <strong className="text-brand-900">{totalApplied}</strong> · AI Selected (Reported):{' '}
            <strong className="text-emerald-700">{applicants.length}</strong>
          </p>
        )}
      </div>

      <section className="space-y-4">
        {applicants.map((app) => {
          const appReports = reports.filter((r) => r.application_id === app.id);
          const latest = appReports[0];
          return (
            <article key={app.id} className="yg-card space-y-4 p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-lg font-bold text-brand-900">{app.candidate_name ?? 'Candidate'}</h3>
                  <p className="text-xs text-brand-900/60">{app.candidate_email ?? ''}</p>
                </div>
                <button
                  type="button"
                  disabled={busyAppId === app.id}
                  onClick={() => handleRun(app.id)}
                  className="btn py-2 text-xs"
                >
                  <Sparkles className="h-4 w-4" />
                  {busyAppId === app.id ? 'Running…' : 'Run Screening'}
                </button>
              </div>

              {latest && (
                <div className="space-y-3 border-t border-brand-100 pt-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={latest.status} />
                    <span className="text-xs text-brand-900/60">
                      {latest.provider}{latest.model_name ? ` (${latest.model_name})` : ''} · {formatDateTime(latest.created_at)}
                    </span>
                  </div>
                  {latest.status === 'failed' ? (
                    <p className="text-xs text-rose-700">{latest.error_message}</p>
                  ) : (
                    <>
                      <div className="grid gap-3 sm:grid-cols-4">
                        <ProgressBar label="Overall" value={latest.overall_score ?? 0} showValue />
                        <ProgressBar label="Skills" value={latest.skills_score ?? 0} showValue />
                        <ProgressBar label="Experience" value={latest.experience_score ?? 0} showValue />
                        <ProgressBar label="Education" value={latest.education_score ?? 0} showValue />
                      </div>
                      <p className="text-sm text-brand-900/80">{latest.recommendation_summary}</p>
                      <div className="grid gap-3 sm:grid-cols-2 text-xs">
                        <div>
                          <strong className="text-emerald-800">Matched:</strong>{' '}
                          {latest.matching_skills.join(', ') || 'None'}
                        </div>
                        <div>
                          <strong className="text-amber-800">Missing / Unverified:</strong>{' '}
                          {latest.missing_skills.join(', ') || 'None'}
                        </div>
                      </div>
                    </>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </section>
    </div>
  );
}
