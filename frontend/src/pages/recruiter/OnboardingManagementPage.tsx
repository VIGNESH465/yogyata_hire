import { useState } from 'react';
import { CheckCircle2, Plus, RotateCcw } from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import { useToast } from '../../context/ToastContext';
import { PageHeader } from '../../components/common/PageHeader';
import { StatusBadge } from '../../components/common/StatusBadge';
import { ProgressBar } from '../../components/ui/ProgressBar';
import { formatDate } from '../../utils/format';

export function OnboardingManagementPage() {
  const { onboardingRecords, updateOnboardingTask, addOnboardingTask } = useAppData();
  const { showToast } = useToast();
  const [newTaskText, setNewTaskText] = useState<Record<string, string>>({});

  const handleVerify = (recId: string, taskId: string, title: string) => {
    updateOnboardingTask(recId, taskId, { status: 'Verified' });
    showToast('Document verified', 'success', `${title} marked as Verified.`);
  };

  const handleReupload = (recId: string, taskId: string, title: string) => {
    updateOnboardingTask(recId, taskId, { status: 'Needs re-upload' });
    showToast('Re-upload requested', 'info', `Asked candidate to re-upload ${title}.`);
  };

  const handleAdd = (recId: string) => {
    const title = (newTaskText[recId] ?? '').trim();
    if (!title) return;
    addOnboardingTask(recId, title, 'Checklist');
    setNewTaskText((prev) => ({ ...prev, [recId]: '' }));
    showToast('Checklist item added', 'success');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Onboarding Management"
        subtitle="Track selected candidates, verify uploaded documents, and manage Day 1 checklists."
      />

      <div className="space-y-6">
        {onboardingRecords.map((rec) => {
          const verifiedCount = rec.tasks.filter((t) => t.status === 'Verified').length;
          const pct = Math.round((verifiedCount / Math.max(1, rec.tasks.length)) * 100);
          return (
            <article key={rec.id} className="yg-card space-y-5 p-6">
              <div className="flex flex-col justify-between gap-4 border-b border-brand-100 pb-4 sm:flex-row sm:items-center">
                <div>
                  <h3 className="font-display text-xl font-extrabold text-brand-900">
                    {rec.candidateName}
                  </h3>
                  <p className="text-sm text-brand-900/65">
                    {rec.jobTitle} · Start date: {formatDate(rec.startDate)} · Buddy: {rec.mentor}
                  </p>
                </div>
                <div className="w-full sm:w-56">
                  <ProgressBar
                    label={`${verifiedCount}/${rec.tasks.length} verified`}
                    value={pct}
                    showValue
                    tone="emerald"
                  />
                </div>
              </div>

              <div className="space-y-2.5">
                {rec.tasks.map((task) => (
                  <div
                    key={task.id}
                    className="flex flex-col justify-between gap-3 rounded-xl border border-brand-100 bg-brand-50/30 p-3.5 sm:flex-row sm:items-center"
                  >
                    <div>
                      <p className="text-sm font-semibold text-brand-900">{task.title}</p>
                      <p className="text-xs text-brand-900/55">
                        {task.category}
                        {task.fileName ? ` · ${task.fileName}` : ''}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={task.status} />
                      {task.status !== 'Verified' && (
                        <button
                          type="button"
                          onClick={() => handleVerify(rec.id, task.id, task.title)}
                          className="btn px-3 py-1.5 text-xs"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Verify
                        </button>
                      )}
                      {task.category === 'Document' && task.status !== 'Needs re-upload' && task.fileName && (
                        <button
                          type="button"
                          onClick={() => handleReupload(rec.id, task.id, task.title)}
                          className="btn-secondary px-3 py-1.5 text-xs"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          Re-upload
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex flex-col gap-2 pt-2 sm:flex-row">
                <input
                  value={newTaskText[rec.id] ?? ''}
                  onChange={(e) => setNewTaskText((prev) => ({ ...prev, [rec.id]: e.target.value }))}
                  placeholder="Add new checklist item…"
                  className="input flex-1"
                />
                <button
                  type="button"
                  onClick={() => handleAdd(rec.id)}
                  className="btn-secondary shrink-0"
                >
                  <Plus className="h-4 w-4" />
                  Add Item
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
