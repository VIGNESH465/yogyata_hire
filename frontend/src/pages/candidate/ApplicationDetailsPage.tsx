import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, RefreshCw, Sparkles, Upload } from 'lucide-react';
import { applicationService } from '../../services/applicationService';
import { hiringService } from '../../services/hiringService';
import { profileService } from '../../services/profileService';
import { screeningService } from '../../services/screeningService';
import type {
  ApplicationDetailResponse,
  CandidateScreeningResponse,
  HiringDecisionCandidateResponse,
  ResumeResponse,
} from '../../types/api';
import { useToast } from '../../context/ToastContext';
import { LoadingState } from '../../components/common/LoadingState';
import { ErrorState } from '../../components/common/ErrorState';
import { StatusBadge } from '../../components/common/StatusBadge';
import { formatDateTime } from '../../utils/format';

export function ApplicationDetailsPage() {
  const { id } = useParams();
  const { showToast } = useToast();
  const [app, setApp] = useState<ApplicationDetailResponse | null>(null);
  const [decisions, setDecisions] = useState<HiringDecisionCandidateResponse[]>([]);
  const [screenings, setScreenings] = useState<CandidateScreeningResponse[]>([]);
  const [resumes, setResumes] = useState<ResumeResponse[]>([]);
  const [selectedResumeId, setSelectedResumeId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [withdrawing, setWithdrawing] = useState(false);
  const [updatingResume, setUpdatingResume] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError('');
    try {
      const [detail, dec, scr, resList] = await Promise.all([
        applicationService.getApplication(id),
        hiringService.listMyApplicationDecisions(id),
        screeningService.getMyApplicationScreenings(id).catch(() => ({ items: [] })),
        profileService.listResumes().catch(() => [] as ResumeResponse[]),
      ]);
      setApp(detail);
      setDecisions(dec.items);
      setScreenings(scr.items);
      setResumes(resList);
      setSelectedResumeId(detail.resume_id ?? resList[0]?.id ?? '');
    } catch (err) {
      setError((err as Error).message || 'Could not load application.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleWithdraw = async () => {
    if (!app) return;
    setWithdrawing(true);
    try {
      await applicationService.withdraw(app.id);
      showToast('Application withdrawn', 'info');
      await load();
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setWithdrawing(false);
    }
  };

  const handleUpdateResume = async () => {
    if (!app || !selectedResumeId) return;
    setUpdatingResume(true);
    try {
      await applicationService.updateResume(app.id, selectedResumeId);
      showToast(
        'Resume updated',
        'success',
        'AI will re-evaluate your updated resume and update your status shortly.',
      );
      await load();
    } catch (err) {
      showToast((err as Error).message || 'Could not update resume.', 'error');
    } finally {
      setUpdatingResume(false);
    }
  };

  if (loading) return <LoadingState label="Loading application..." />;
  if (error || !app) return <ErrorState message={error || 'Not found'} onRetry={load} />;

  const canWithdraw = !['withdrawn', 'rejected', 'selected'].includes(app.status);
  const canUpdateResume = app.status === 'applied' || app.status === 'screening';
  const latestScreening = screenings[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link to="/candidate/applications" className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 hover:underline">
          <ArrowLeft className="h-4 w-4" /> Back to applications
        </Link>
        <button type="button" onClick={load} className="btn-secondary py-1.5 text-xs">
          <RefreshCw className="h-3.5 w-3.5" /> Refresh status
        </button>
      </div>

      <div className="yg-card space-y-5 p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-brand-100 pb-4">
          <div>
            <h1 className="font-display text-2xl font-extrabold text-brand-900">{app.job_title ?? 'Job'}</h1>
            <p className="text-sm text-brand-900/65">{app.company_name ?? 'Employer'} · Applied {formatDateTime(app.applied_at)}</p>
          </div>
          <div className="flex items-center gap-3">
            <StatusBadge status={app.status} />
            {canWithdraw && (
              <button type="button" disabled={withdrawing} onClick={handleWithdraw} className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100">
                {withdrawing ? 'Withdrawing…' : 'Withdraw'}
              </button>
            )}
          </div>
        </div>

        {/* AI Resume Screening Status & Update Resume */}
        <section className="rounded-2xl border border-brand-100 bg-brand-50/40 p-4 space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-brand-900">
            <Sparkles className="h-4 w-4 text-brand-600" />
            AI Resume Evaluation Status
          </div>
          {latestScreening ? (
            <div className="space-y-2 text-xs text-brand-900/80">
              <p className="flex items-center gap-1.5 font-semibold text-emerald-800">
                <CheckCircle2 className="h-4 w-4" />
                Evaluated {formatDateTime(latestScreening.created_at)}
              </p>
              {latestScreening.recommendation_summary && (
                <p>{latestScreening.recommendation_summary}</p>
              )}
              <div className="grid gap-2 sm:grid-cols-2">
                <div>
                  <strong className="text-emerald-800">Matched skills:</strong>{' '}
                  {latestScreening.matching_skills.join(', ') || 'None detected yet'}
                </div>
                <div>
                  <strong className="text-amber-800">Missing / unverified:</strong>{' '}
                  {latestScreening.missing_skills.join(', ') || 'None'}
                </div>
              </div>
            </div>
          ) : (
            <p className="text-xs text-brand-900/70">
              Your resume is queued for automatic AI screening. Wait a minute and click <strong>Refresh status</strong> to see your updated status.
              Once selected by AI screening, your profile will be reported to the recruiter.
            </p>
          )}

          {canUpdateResume && (
            <div className="flex flex-wrap items-center gap-2 border-t border-brand-100 pt-3">
              {resumes.length === 0 ? (
                <Link to="/candidate/profile" className="btn-secondary py-1.5 text-xs">
                  <Upload className="h-3.5 w-3.5" /> Upload a PDF resume in Profile
                </Link>
              ) : (
                <>
                  <select
                    className="input max-w-xs text-xs"
                    value={selectedResumeId}
                    onChange={(e) => setSelectedResumeId(e.target.value)}
                  >
                    {resumes.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.original_filename} {r.is_primary ? '(Primary)' : ''}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={updatingResume || !selectedResumeId}
                    onClick={handleUpdateResume}
                    className="btn py-1.5 text-xs"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    {updatingResume ? 'Updating…' : 'Update resume & re-screen'}
                  </button>
                  <Link to="/candidate/profile" className="link text-xs">Upload new PDF</Link>
                </>
              )}
            </div>
          )}
        </section>

        {app.cover_letter && (
          <section>
            <h2 className="text-sm font-bold text-brand-900">Cover letter</h2>
            <p className="mt-1 whitespace-pre-line text-sm text-brand-900/75">{app.cover_letter}</p>
          </section>
        )}

        <section>
          <h2 className="text-sm font-bold text-brand-900">Status history</h2>
          <ul className="mt-2 divide-y divide-brand-100">
            {app.status_history.map((h) => (
              <li key={h.id} className="py-2.5 text-sm">
                <span className="font-semibold capitalize text-brand-900">{h.to_status.replace('_', ' ')}</span>
                <span className="ml-2 text-xs text-brand-900/50">{formatDateTime(h.created_at)}</span>
                {h.note && <p className="mt-0.5 text-xs text-brand-900/70">{h.note}</p>}
              </li>
            ))}
          </ul>
        </section>

        {decisions.length > 0 && (
          <section>
            <h2 className="text-sm font-bold text-brand-900">Hiring updates</h2>
            <ul className="mt-2 space-y-2">
              {decisions.map((d) => (
                <li key={d.id} className="rounded-xl bg-brand-50/60 p-3 text-sm">
                  <StatusBadge status={d.decision} />
                  {d.feedback && <p className="mt-1 text-xs text-brand-900/80">{d.feedback}</p>}
                  <p className="mt-1 text-[11px] text-brand-900/50">{formatDateTime(d.created_at)}</p>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
