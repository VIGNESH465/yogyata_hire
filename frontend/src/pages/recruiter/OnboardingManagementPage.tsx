import { useState } from 'react';
import { CheckCircle2, Plus, RotateCcw, Eye, FileText, History } from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import { useToast } from '../../context/ToastContext';
import { PageHeader } from '../../components/common/PageHeader';
import { StatusBadge } from '../../components/common/StatusBadge';
import { Modal } from '../../components/common/Modal';
import { ProgressBar } from '../../components/ui/ProgressBar';
import { DocumentPreviewModal } from '../../components/onboarding/DocumentPreviewModal';
import { formatDate } from '../../utils/format';
import { OnboardingTask } from '../../types';

interface RejectTarget {
  recordId: string;
  taskId: string;
  title: string;
  candidateName: string;
}

interface PreviewTarget {
  task: OnboardingTask;
  candidateName: string;
}

export function OnboardingManagementPage() {
  const { onboardingRecords, reviewOnboardingTask, addOnboardingTask } = useAppData();
  const { showToast } = useToast();
  const [newTaskText, setNewTaskText] = useState<Record<string, string>>({});
  const [rejectTarget, setRejectTarget] = useState<RejectTarget | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectError, setRejectError] = useState('');
  const [previewTarget, setPreviewTarget] = useState<PreviewTarget | null>(null);

  const handleVerify = (recId: string, taskId: string, title: string) => {
    reviewOnboardingTask(recId, taskId, 'verify');
    showToast('Document verified', 'success', `${title} marked as Verified.`);
  };

  const openReject = (target: RejectTarget) => {
    setRejectTarget(target);
    setRejectReason('');
    setRejectError('');
  };

  const handleRejectSubmit = () => {
    if (!rejectTarget) return;
    const reason = rejectReason.trim();
    if (reason.length < 5) {
      setRejectError('Provide a clear reason (at least 5 characters) so the candidate knows what to fix.');
      return;
    }
    reviewOnboardingTask(rejectTarget.recordId, rejectTarget.taskId, 'reject', reason);
    showToast('Resubmission requested', 'info', `Asked ${rejectTarget.candidateName} to resubmit ${rejectTarget.title}.`);
    setRejectTarget(null);
  };

  const handleAdd = (recId: string) => {
    const title = (newTaskText[recId] ?? '').trim();
    if (!title) return;
    addOnboardingTask(recId, title, 'Checklist');
    setNewTaskText((prev) => ({ ...prev, [recId]: '' }));
    showToast('Checklist item added', 'success');
  };

  const canVerify = (task: OnboardingTask) =>
    task.category === 'Document'
      ? task.status === 'Uploaded'
      : task.status !== 'Verified';

  const canRequestResubmission = (task: OnboardingTask) =>
    task.category === 'Document' && Boolean(task.fileName) && task.status !== 'Needs re-upload';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Onboarding Management"
        subtitle="Track selected candidates, preview and verify uploaded documents, request resubmissions, and manage Day 1 checklists."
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
                  <div key={task.id} className="rounded-xl border border-brand-100 bg-brand-50/30 p-3.5">
                    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-brand-900">{task.title}</p>
                        <p className="mt-0.5 text-xs text-brand-900/55">
                          {task.category}
                          {task.fileName ? ` · ${task.fileName}` : ''}
                          {task.fileSizeKb ? ` (${task.fileSizeKb} KB)` : ''}
                        </p>
                        {task.category === 'Document' && !task.fileName && (
                          <p className="mt-1 text-[11px] font-medium text-amber-700">
                            Waiting for the candidate to upload a document.
                          </p>
                        )}
                        {task.status === 'Needs re-upload' && task.rejectionReason && (
                          <p className="mt-1.5 rounded-lg bg-rose-50 px-2.5 py-1.5 text-xs text-rose-800">
                            <strong>Reason sent:</strong> {task.rejectionReason}
                          </p>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge status={task.status} />
                        {task.category === 'Document' && task.fileName && (
                          <button
                            type="button"
                            onClick={() => setPreviewTarget({ task, candidateName: rec.candidateName })}
                            className="btn-secondary px-3 py-1.5 text-xs"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            Preview
                          </button>
                        )}
                        {canVerify(task) ? (
                          <button
                            type="button"
                            onClick={() => handleVerify(rec.id, task.id, task.title)}
                            className="btn px-3 py-1.5 text-xs"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Verify
                          </button>
                        ) : task.category === 'Document' && task.status !== 'Verified' ? (
                          <button
                            type="button"
                            disabled
                            title={
                              task.status === 'Needs re-upload'
                                ? 'Waiting for the candidate to resubmit this document.'
                                : 'Verify becomes available after the candidate uploads this document.'
                            }
                            className="btn-secondary cursor-not-allowed px-3 py-1.5 text-xs opacity-50"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Verify
                          </button>
                        ) : null}
                        {canRequestResubmission(task) && (
                          <button
                            type="button"
                            onClick={() =>
                              openReject({
                                recordId: rec.id,
                                taskId: task.id,
                                title: task.title,
                                candidateName: rec.candidateName,
                              })
                            }
                            className="btn-secondary px-3 py-1.5 text-xs text-rose-700 hover:border-rose-300 hover:bg-rose-50"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            Request resubmission
                          </button>
                        )}
                      </div>
                    </div>

                    {(task.reviewHistory?.length ?? 0) > 0 && (
                      <details className="mt-2.5 border-t border-brand-100 pt-2">
                        <summary className="flex cursor-pointer items-center gap-1.5 text-[11px] font-semibold text-brand-900/55">
                          <History className="h-3 w-3" />
                          History ({task.reviewHistory?.length})
                        </summary>
                        <ul className="mt-2 space-y-1 text-[11px] text-brand-900/65">
                          {[...(task.reviewHistory ?? [])].reverse().map((event, index) => (
                            <li key={`${event.action}-${event.at}-${index}`}>
                              <span className="font-semibold text-brand-900">{event.action}</span> by {event.by}
                              {' · '}
                              {formatDate(event.at)}
                              {event.note ? ` — ${event.note}` : ''}
                            </li>
                          ))}
                        </ul>
                      </details>
                    )}
                  </div>
                ))}
              </div>

              <div className="flex flex-col gap-2 pt-2 sm:flex-row">
                <input
                  value={newTaskText[rec.id] ?? ''}
                  onChange={(e) => setNewTaskText((prev) => ({ ...prev, [rec.id]: e.target.value }))}
                  placeholder="Add new checklist item…"
                  aria-label="Add new checklist item"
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

      {/* Request resubmission modal */}
      <Modal
        open={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title="Request document resubmission"
        subtitle={rejectTarget ? `${rejectTarget.candidateName} · ${rejectTarget.title}` : undefined}
        size="md"
      >
        <div className="space-y-4">
          <div className="flex items-start gap-2.5 rounded-xl border border-brand-100 bg-brand-50/50 p-3.5 text-xs text-brand-900/70">
            <FileText className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
            <p>
              The document will be marked <strong>Needs re-upload</strong>, the candidate will see your reason
              on their onboarding page, and you&apos;ll be notified when a replacement is uploaded.
            </p>
          </div>
          <div>
            <label htmlFor="reject-reason" className="mb-1 block text-xs font-semibold text-brand-900/75">
              Reason for resubmission <span className="text-rose-600">*</span>
            </label>
            <textarea
              id="reject-reason"
              rows={4}
              value={rejectReason}
              onChange={(e) => {
                setRejectReason(e.target.value);
                if (rejectError) setRejectError('');
              }}
              className="input resize-none"
              placeholder="e.g. The uploaded image is blurry. Please upload a clear scan of the full page."
            />
            {rejectError && <p className="mt-1 text-xs font-medium text-rose-600">{rejectError}</p>}
          </div>
          <div className="flex flex-wrap justify-end gap-3 pt-2">
            <button type="button" onClick={() => setRejectTarget(null)} className="btn-secondary">
              Cancel
            </button>
            <button type="button" onClick={handleRejectSubmit} className="btn-danger">
              Send resubmission request
            </button>
          </div>
        </div>
      </Modal>

      <DocumentPreviewModal
        open={Boolean(previewTarget)}
        onClose={() => setPreviewTarget(null)}
        task={previewTarget?.task ?? null}
        candidateName={previewTarget?.candidateName ?? ''}
      />
    </div>
  );
}
