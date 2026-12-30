import { useCallback, useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { onboardingService } from '../../services/onboardingService';
import type { OnboardingRecordResponse } from '../../types/api';
import { useToast } from '../../context/ToastContext';
import { PageHeader } from '../../components/common/PageHeader';
import { LoadingState } from '../../components/common/LoadingState';
import { ErrorState } from '../../components/common/ErrorState';
import { EmptyState } from '../../components/common/EmptyState';
import { StatusBadge } from '../../components/common/StatusBadge';
import { ProgressBar } from '../../components/ui/ProgressBar';

export function OnboardingManagementPage() {
  const { showToast } = useToast();
  const [records, setRecords] = useState<OnboardingRecordResponse[]>([]);
  const [newTask, setNewTask] = useState<Record<string, { title: string; description: string; is_required: boolean }>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await onboardingService.listRecruiter({ page_size: 50 });
      setRecords(res.items);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) return <LoadingState label="Loading onboarding records..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Onboarding Management"
        subtitle="Manage checklists for candidates who have accepted offers."
      />
      {records.length === 0 ? (
        <EmptyState title="No onboarding records" description="Onboarding records are created automatically when a candidate accepts an offer." />
      ) : (
        <div className="space-y-5">
          {records.map((rec) => {
            const draft = newTask[rec.id] ?? { title: '', description: '', is_required: true };
            return (
              <section key={rec.id} className="yg-card space-y-4 p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-lg font-bold text-brand-900">{rec.candidate_name ?? 'Candidate'}</h3>
                    <p className="text-xs text-brand-900/60">{rec.completed_tasks}/{rec.total_tasks} tasks complete</p>
                  </div>
                  <StatusBadge status={rec.status} />
                </div>
                <ProgressBar label="Progress" value={rec.progress_percentage} showValue />

                <ul className="divide-y divide-brand-100">
                  {rec.tasks.map((t) => (
                    <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                      <div>
                        <p className="font-semibold text-brand-900">{t.title} {t.is_required ? '*' : ''}</p>
                        {t.candidate_notes && <p className="text-xs text-brand-900/65">Candidate note: {t.candidate_notes}</p>}
                      </div>
                      <div className="flex items-center gap-2">
                        <StatusBadge status={t.status} />
                        <button
                          type="button"
                          onClick={async () => {
                            await onboardingService.deleteTask(rec.id, t.id);
                            await load();
                          }}
                          className="rounded-lg border border-rose-200 p-1 text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>

                <div className="flex flex-wrap items-center gap-2 border-t border-brand-100 pt-3">
                  <input className="input flex-1 text-xs" placeholder="New task title" value={draft.title} onChange={(e) => setNewTask((p) => ({ ...p, [rec.id]: { ...draft, title: e.target.value } }))} />
                  <input className="input flex-1 text-xs" placeholder="Description (optional)" value={draft.description} onChange={(e) => setNewTask((p) => ({ ...p, [rec.id]: { ...draft, description: e.target.value } }))} />
                  <button
                    type="button"
                    className="btn py-1.5 text-xs"
                    onClick={async () => {
                      if (!draft.title.trim()) return;
                      try {
                        await onboardingService.addTask(rec.id, {
                          title: draft.title,
                          description: draft.description || undefined,
                          is_required: draft.is_required,
                          order_index: rec.tasks.length,
                        });
                        setNewTask((p) => ({ ...p, [rec.id]: { title: '', description: '', is_required: true } }));
                        showToast('Task added', 'success');
                        await load();
                      } catch (err) {
                        showToast((err as Error).message, 'error');
                      }
                    }}
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Task
                  </button>
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
