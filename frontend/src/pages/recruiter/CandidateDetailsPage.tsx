import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Download } from 'lucide-react';
import { hiringService } from '../../services/hiringService';
import { applicationService } from '../../services/applicationService';
import { profileService } from '../../services/profileService';
import type { ApplicationStatusApi, CandidateReviewPacketResponse } from '../../types/api';
import { useToast } from '../../context/ToastContext';
import { LoadingState } from '../../components/common/LoadingState';
import { ErrorState } from '../../components/common/ErrorState';
import { StatusBadge } from '../../components/common/StatusBadge';
import { formatDateTime } from '../../utils/format';

export function CandidateDetailsPage() {
  const { id } = useParams();
  const { showToast } = useToast();
  const [packet, setPacket] = useState<CandidateReviewPacketResponse | null>(null);
  const [nextStatus, setNextStatus] = useState<ApplicationStatusApi>('screening');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError('');
    try {
      const data = await hiringService.getReviewPacket(id);
      setPacket(data);
      setNextStatus(data.application_status);
    } catch (err) {
      setError((err as Error).message || 'Could not load candidate review packet.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleStatusUpdate = async () => {
    if (!packet) return;
    try {
      await applicationService.updateStatus(packet.application_id, nextStatus);
      showToast('Application status updated', 'success');
      await load();
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  if (loading) return <LoadingState label="Loading review packet..." />;
  if (error || !packet) return <ErrorState message={error || 'Not found'} onRetry={load} />;

  return (
    <div className="space-y-6">
      <Link to="/recruiter/applicants" className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 hover:underline">
        <ArrowLeft className="h-4 w-4" /> Back to applicants
      </Link>

      <div className="yg-card space-y-6 p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-brand-100 pb-4">
          <div>
            <h1 className="font-display text-2xl font-extrabold text-brand-900">{packet.candidate_name}</h1>
            <p className="text-sm text-brand-900/65">{packet.candidate_email} · {packet.job_title}</p>
            <p className="text-xs text-brand-900/50">Applied {formatDateTime(packet.applied_at)}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={packet.application_status} />
            {packet.resume_id && (
              <button
                type="button"
                onClick={() => profileService.downloadResume(packet.resume_id!, `${packet.candidate_name}_resume`)}
                className="btn-secondary py-1.5 text-xs"
              >
                <Download className="h-3.5 w-3.5" /> Resume
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            className="input w-56"
            value={nextStatus}
            onChange={(e) => setNextStatus(e.target.value as ApplicationStatusApi)}
          >
            <option value="applied">Applied</option>
            <option value="screening">Screening</option>
            <option value="shortlisted">Shortlisted</option>
            <option value="assessment">Assessment</option>
            <option value="project_evaluation">Project Evaluation</option>
            <option value="selected">Selected</option>
            <option value="rejected">Rejected</option>
          </select>
          <button type="button" onClick={handleStatusUpdate} className="btn py-2 text-xs">
            Update status
          </button>
        </div>

        {packet.candidate_profile && (
          <section className="space-y-2">
            <h2 className="font-display text-base font-bold text-brand-900">Profile summary</h2>
            {packet.candidate_profile.headline && <p className="text-sm font-medium text-brand-800">{packet.candidate_profile.headline}</p>}
            {packet.candidate_profile.bio && <p className="text-sm text-brand-900/75">{packet.candidate_profile.bio}</p>}
            <div className="flex flex-wrap gap-1.5">
              {packet.candidate_profile.skills.map((s) => (
                <span key={s.name} className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-semibold text-brand-700">
                  {s.name}
                </span>
              ))}
            </div>
          </section>
        )}

        <div className="grid gap-4 md:grid-cols-2">
          <section className="rounded-xl border border-brand-100 p-4">
            <h3 className="text-sm font-bold text-brand-900">Screening reports ({packet.screenings.length})</h3>
            {packet.screenings.length === 0 ? (
              <p className="mt-1 text-xs text-brand-900/60">No screening run yet.</p>
            ) : (
              packet.screenings.slice(0, 2).map((s) => (
                <div key={s.id} className="mt-2 text-xs">
                  <p className="font-semibold">Score: {s.overall_score ?? '—'}/100 ({s.provider})</p>
                  <p className="text-brand-900/70">{s.recommendation_summary ?? s.error_message}</p>
                </div>
              ))
            )}
          </section>
          <section className="rounded-xl border border-brand-100 p-4">
            <h3 className="text-sm font-bold text-brand-900">Assessments ({packet.assessment_summaries.length})</h3>
            {packet.assessment_summaries.length === 0 ? (
              <p className="mt-1 text-xs text-brand-900/60">No assessments assigned.</p>
            ) : (
              packet.assessment_summaries.map((a) => (
                <p key={a.id} className="mt-1 text-xs">
                  <strong>{a.assessment_title}</strong>: {a.status} {a.percentage != null ? `(${a.percentage.toFixed(1)}%)` : ''}
                </p>
              ))
            )}
          </section>
        </div>

        <section className="rounded-xl border border-brand-100 p-4">
          <h3 className="text-sm font-bold text-brand-900">Hiring decisions ({packet.decisions.length})</h3>
          {packet.decisions.length === 0 ? (
            <p className="mt-1 text-xs text-brand-900/60">No decisions recorded yet.</p>
          ) : (
            <ul className="mt-2 divide-y divide-brand-100 text-xs">
              {packet.decisions.map((d) => (
                <li key={d.id} className="py-2">
                  <StatusBadge status={d.decision} />
                  {d.reason && <span className="ml-2 text-brand-900/80">{d.reason}</span>}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
