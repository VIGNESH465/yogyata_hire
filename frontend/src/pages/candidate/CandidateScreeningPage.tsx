import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, CheckCircle2, AlertTriangle } from 'lucide-react';
import { applicationService } from '../../services/applicationService';
import { screeningService } from '../../services/screeningService';
import type { ApplicationResponse, CandidateScreeningResponse } from '../../types/api';
import { PageHeader } from '../../components/common/PageHeader';
import { LoadingState } from '../../components/common/LoadingState';
import { ErrorState } from '../../components/common/ErrorState';
import { EmptyState } from '../../components/common/EmptyState';
import { StatusBadge } from '../../components/common/StatusBadge';
import { formatDateTime } from '../../utils/format';

interface AppScreeningRow {
  app: ApplicationResponse;
  reports: CandidateScreeningResponse[];
}

export function CandidateScreeningPage() {
  const [rows, setRows] = useState<AppScreeningRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const appRes = await applicationService.listMyApplications({ page_size: 50 });
      const fetched = await Promise.all(
        appRes.items.map(async (app) => {
          try {
            const scr = await screeningService.getMyApplicationScreenings(app.id);
            return { app, reports: scr.items };
          } catch {
            return { app, reports: [] };
          }
        }),
      );
      setRows(fetched);
    } catch (err) {
      setError((err as Error).message || 'Could not load screening status.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) return <LoadingState label="Loading screening feedback..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Resume Screening"
        subtitle="Candidate-safe feedback from persisted recruiter-triggered screening runs."
      />

      <div className="flex items-start gap-3 rounded-2xl border border-brand-200 bg-brand-50/80 p-4 text-sm text-brand-900/80">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-brand-600" />
        <p>
          Internal numeric match scores and recruiter notes are never shown here. Only skills detected, unverified skills, and qualitative guidance are displayed. Human recruiters review every application.
        </p>
      </div>

      {rows.length === 0 ? (
        <EmptyState
          title="No applications yet"
          description="Apply to a job to track resume screening feedback once a recruiter runs screening."
          action={<Link to="/candidate/jobs" className="btn">Browse Jobs</Link>}
        />
      ) : (
        <div className="space-y-4">
          {rows.map(({ app, reports }) => {
            const latest = reports[0];
            return (
              <article key={app.id} className="yg-card space-y-4 p-6">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-brand-100 pb-4">
                  <div>
                    <h3 className="font-display text-lg font-extrabold text-brand-900">{app.job_title ?? 'Job'}</h3>
                    <p className="text-xs text-brand-900/60">{app.company_name ?? 'Employer'}</p>
                  </div>
                  <StatusBadge status={latest ? 'completed' : 'pending'} />
                </div>

                {!latest ? (
                  <p className="text-sm text-brand-900/65">
                    No completed screening report is available yet for this application.
                  </p>
                ) : (
                  <div className="space-y-4">
                    <p className="text-sm text-brand-900/80">{latest.recommendation_summary}</p>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
                        <p className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase text-emerald-800">
                          <CheckCircle2 className="h-4 w-4" /> Skills evidenced
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {latest.matching_skills.length === 0 ? (
                            <span className="text-xs text-emerald-800/70">None listed</span>
                          ) : (
                            latest.matching_skills.map((s) => (
                              <span key={s} className="rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                                {s}
                              </span>
                            ))
                          )}
                        </div>
                      </div>
                      <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4">
                        <p className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase text-amber-800">
                          <AlertTriangle className="h-4 w-4" /> Skills not yet evidenced
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {latest.missing_skills.length === 0 ? (
                            <span className="text-xs text-amber-800/70">All listed skills evidenced</span>
                          ) : (
                            latest.missing_skills.map((s) => (
                              <span key={s} className="rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                                {s}
                              </span>
                            ))
                          )}
                        </div>
                      </div>
                    </div>
                    {latest.missing_information_notes.length > 0 && (
                      <ul className="list-disc pl-5 text-xs text-brand-900/70">
                        {latest.missing_information_notes.map((n, idx) => (
                          <li key={idx}>{n}</li>
                        ))}
                      </ul>
                    )}
                    <p className="text-[11px] text-brand-900/50">Screened {formatDateTime(latest.created_at)}</p>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
