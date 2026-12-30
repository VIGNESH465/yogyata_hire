import { useCallback, useEffect, useState } from 'react';
import { onboardingService } from '../../services/onboardingService';
import type { OnboardingRecordResponse, OnboardingTaskStatusApi } from '../../types/api';
import { useToast } from '../../context/ToastContext';
import { PageHeader } from '../../components/common/PageHeader';
import { LoadingState } from '../../components/common/LoadingState';
import { ErrorState } from '../../components/common/ErrorState';
import { EmptyState } from '../../components/common/EmptyState';
import { StatusBadge } from '../../components/common/StatusBadge';
import { ProgressBar } from '../../components/ui/ProgressBar';
import { formatDate } from '../../utils/format';

export function CandidateOnboardingPage() {
  const { showToast } = useToast();
  const [records, setRecords] = useState<OnboardingRecordResponse[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await onboardingService.listMyOnboardings({ page_size: 20 });
      setRecords(res.items);
    } catch (err) {
      setError((err as Error).message || 'Could not load onboarding records.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const updateTask = async (onboardingId: string, taskId: string, status: OnboardingTaskStatusApi) => {
    setBusyId(taskId);
    try {
      await onboardingService.updateTaskCandidate(onboardingId, taskId, {
        status,
        candidate_notes: notes[taskId]?.trim() || undefined,
      });
      showToast('Task updated', 'success');
      await load();
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setBusyId(null);
    }
  };

  if (loading) return <LoadingState label="Loading onboarding..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Onboarding"
        subtitle="Track and update your assigned onboarding checklist tasks. (Simulated browser-local document uploads have been removed; use task notes to confirm completion.)"
      />
      {records.length === 0 ? (
        <EmptyState title="No onboarding record yet" description="Accept an offer to begin onboarding." />
      ) : (
        <div className="space-y-6">
          {records.map((rec) => (
            <section key={rec.id} className="yg-card space-y-5 p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-bold text-brand-900">Onboarding Checklist</h2>
                  <p className="text-xs text-brand-900/60">
                    Start date: {rec.start_date ? formatDate(rec.start_date) : 'TBD'} · {rec.completed_tasks}/{rec.total_tasks} tasks complete
                  </p>
                </div>
                <StatusBadge status={rec.status} />
              </div>
              <ProgressBar label="Overall progress" value={rec.progress_percentage} showValue />

              {rec.tasks.length === 0 ? (
                <p className="text-sm text-brand-900/60">Your recruiter has not added any checklist tasks yet.</p>
              ) : (
                <div className="space-y-3">
                  {rec.tasks.map((task) => (
                    <article key={task.id} className="rounded-xl border border-brand-100 p-4 space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="font-bold text-brand-900">
                            {task.title} {task.is_required && <span className="text-xs text-rose-600">*</span>}
                          </p>
                          {task.description && <p className="text-xs text-brand-900/70">{task.description}</p>}
                          {task.due_date && (
                            <p className="text-[11px] text-brand-900/50">
                              Due {formatDate(task.due_date)}{task.is_overdue ? ' (Overdue)' : ''}
                            </p>
                          )}
                        </div>
                        <StatusBadge status={task.status} />
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          className="input flex-1 text-xs"
                          placeholder="Optional note..."
                          value={notes[task.id] ?? task.candidate_notes ?? ''}
                          onChange={(e) => setNotes((prev) => ({ ...prev, [task.id]: e.target.value }))}
                        />
                        <button
                          type="button"
                          disabled={busyId === task.id}
                          onClick={() => updateTask(rec.id, task.id, 'in_progress')}
                          className="btn-secondary py-1.5 text-xs"
                        >
                          In Progress
                        </button>
                        <button
                          type="button"
                          disabled={busyId === task.id}
                          onClick={() => updateTask(rec.id, task.id, 'completed')}
                          className="btn py-1.5 text-xs"
                        >
                          Mark Complete
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
