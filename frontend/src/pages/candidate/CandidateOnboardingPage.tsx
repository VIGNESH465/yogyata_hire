import { useState } from 'react';
import { AlertCircle, CheckCircle2, Eye, FileText, Upload, History } from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import { useToast } from '../../context/ToastContext';
import { PageHeader } from '../../components/common/PageHeader';
import { StatusBadge } from '../../components/common/StatusBadge';
import { ProgressBar } from '../../components/ui/ProgressBar';
import { DocumentPreviewModal } from '../../components/onboarding/DocumentPreviewModal';
import { OnboardingTask } from '../../types';
import { formatDate } from '../../utils/format';
import { saveDocument } from '../../utils/fileStore';

const ACCEPTED_EXTENSIONS = ['.pdf', '.jpg', '.jpeg', '.png'];
const MAX_FILE_MB = 5;

function fileTypeFromName(name: string): string {
  const lower = name.toLowerCase();
  if (lower.endsWith('.pdf')) return 'application/pdf';
  if (lower.endsWith('.png')) return 'image/png';
  return 'image/jpeg';
}

export function CandidateOnboardingPage() {
  const { onboardingRecords, candidateProfile, uploadOnboardingDocument, updateOnboardingTask } =
    useAppData();
  const { showToast } = useToast();
  const [previewTask, setPreviewTask] = useState<OnboardingTask | null>(null);
  const [uploadingTaskId, setUploadingTaskId] = useState<string | null>(null);
  const [uploadErrors, setUploadErrors] = useState<Record<string, string>>({});
  const [lastUpload, setLastUpload] = useState<{
    taskTitle: string;
    fileName: string;
    resubmitted: boolean;
  } | null>(null);

  const record =
    onboardingRecords.find((r) => r.candidateEmail === candidateProfile.email) ??
    onboardingRecords[0];

  if (!record) return null;

  const verifiedCount = record.tasks.filter((t) => t.status === 'Verified').length;
  const awaitingCount = record.tasks.filter((t) => t.status === 'Uploaded').length;
  const needsActionCount = record.tasks.filter(
    (t) => t.status === 'Pending' || t.status === 'Needs re-upload',
  ).length;
  const needsResubmissionCount = record.tasks.filter((t) => t.status === 'Needs re-upload').length;
  const doneCount = verifiedCount + awaitingCount;
  const pct = Math.round((doneCount / Math.max(1, record.tasks.length)) * 100);
  const priority: Record<OnboardingTask['status'], number> = {
    'Needs re-upload': 0,
    Pending: 1,
    Uploaded: 2,
    Verified: 3,
  };
  const sortedTasks = record.tasks
    .map((task, index) => ({ task, index }))
    .sort((a, b) => priority[a.task.status] - priority[b.task.status] || a.index - b.index)
    .map(({ task }) => task);

  const setTaskError = (taskId: string, message: string) => {
    setUploadErrors((prev) => ({ ...prev, [taskId]: message }));
  };

  const handleUpload = async (task: OnboardingTask, file?: File, inputEl?: HTMLInputElement) => {
    if (inputEl) inputEl.value = '';
    if (!file) return;

    const name = file.name;
    const lower = name.toLowerCase();
    if (!ACCEPTED_EXTENSIONS.some((ext) => lower.endsWith(ext))) {
      setTaskError(task.id, 'Unsupported file type. Upload a PDF, JPG, or PNG file.');
      showToast('Unsupported file', 'error', 'Upload a PDF, JPG, or PNG file.');
      return;
    }
    if (file.size > MAX_FILE_MB * 1024 * 1024) {
      setTaskError(task.id, `File is too large (${(file.size / (1024 * 1024)).toFixed(1)} MB). Maximum size is ${MAX_FILE_MB} MB.`);
      showToast('File too large', 'error', `Keep documents under ${MAX_FILE_MB} MB.`);
      return;
    }

    setTaskError(task.id, '');
    setUploadingTaskId(task.id);
    const wasResubmission = task.status === 'Needs re-upload' || Boolean(task.rejectionReason);
    const fileId = `doc-${record.id}-${task.id}-${Date.now()}`;
    try {
      await saveDocument(fileId, file);
      uploadOnboardingDocument(record.id, task.id, {
        fileId,
        fileName: name,
        fileType: file.type || fileTypeFromName(name),
        fileSizeKb: Math.max(1, Math.round(file.size / 1024)),
      });
      setLastUpload({ taskTitle: task.title, fileName: name, resubmitted: wasResubmission });
      showToast(
        wasResubmission ? 'Document resubmitted' : 'Document uploaded',
        'success',
        wasResubmission
          ? `${name} sent back to the recruiter for review.`
          : `${name} attached for ${task.title}.`,
      );
    } catch {
      setTaskError(task.id, 'Could not store this file in your browser. Please try again.');
      showToast('Upload failed', 'error', 'Could not store the file locally. Please try again.');
    } finally {
      setUploadingTaskId(null);
    }
  };

  const handleCheck = (taskId: string, title: string) => {
    updateOnboardingTask(record.id, taskId, { status: 'Verified' });
    showToast('Task completed', 'success', `"${title}" marked complete.`);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Onboarding"
        subtitle="Complete your checklist and upload required documents before your joining date."
      />

      {/* Progress Summary */}
      <section className="yg-card p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h3 className="font-display text-lg font-extrabold text-brand-900">
              {record.jobTitle} · Onboarding Readiness
            </h3>
            <p className="mt-1 text-sm text-brand-900/65">
              Start date: <strong>{formatDate(record.startDate)}</strong> · Onboarding buddy:{' '}
              <strong>{record.mentor}</strong>
            </p>
          </div>
          <span className="rounded-full bg-brand-100 px-3.5 py-1.5 text-sm font-bold text-brand-700">
            {doneCount} of {record.tasks.length} complete
          </span>
        </div>
        <div className="mt-5">
          <ProgressBar label="Overall progress" value={pct} showValue tone="emerald" />
        </div>
        <div className="mt-4 grid gap-2 text-xs sm:grid-cols-3">
          <div className="rounded-xl border border-emerald-100 bg-emerald-50/50 px-3.5 py-2.5 font-semibold text-emerald-800">
            {verifiedCount} verified
          </div>
          <div className="rounded-xl border border-sky-100 bg-sky-50/50 px-3.5 py-2.5 font-semibold text-sky-800">
            {awaitingCount} awaiting recruiter verification
          </div>
          <div
            className={`rounded-xl border px-3.5 py-2.5 font-semibold ${
              needsActionCount > 0
                ? 'border-amber-200 bg-amber-50/60 text-amber-900'
                : 'border-brand-100 bg-brand-50/50 text-brand-800'
            }`}
          >
            {needsActionCount} needing your action
            {needsResubmissionCount > 0 ? ` (${needsResubmissionCount} resubmission)` : ''}
          </div>
        </div>
      </section>

      {lastUpload && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900"
        >
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
          <div>
            <p className="font-bold">
              {lastUpload.resubmitted ? 'Corrected document resubmitted' : 'Document uploaded'}
            </p>
            <p className="mt-0.5 text-xs">
              <strong>{lastUpload.fileName}</strong> for {lastUpload.taskTitle} is now awaiting
              recruiter verification. You will be notified when it is verified or if another
              correction is needed.
            </p>
          </div>
        </div>
      )}

      {/* Checklist Items */}
      <div className="space-y-3">
        {sortedTasks.map((task) => {
          const needsResubmission = task.status === 'Needs re-upload';
          const uploading = uploadingTaskId === task.id;
          return (
            <article key={task.id} className="yg-card space-y-3 p-5">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div className="flex items-start gap-3.5">
                  <span
                    className={`mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl ${
                      task.status === 'Verified'
                        ? 'bg-emerald-50 text-emerald-600'
                        : task.status === 'Uploaded'
                          ? 'bg-sky-50 text-sky-600'
                          : needsResubmission
                            ? 'bg-rose-50 text-rose-600'
                            : 'bg-brand-50 text-brand-600'
                    }`}
                  >
                    {task.status === 'Verified' ? (
                      <CheckCircle2 className="h-5 w-5" />
                    ) : (
                      <FileText className="h-5 w-5" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="text-sm font-bold text-brand-900">{task.title}</h4>
                      {task.required && (
                        <span className="rounded bg-rose-50 px-1.5 py-0.5 text-[10px] font-bold uppercase text-rose-700">
                          Required
                        </span>
                      )}
                    </div>
                    <p className="mt-1 break-words text-xs text-brand-900/60">
                      {task.category}
                      {task.fileName ? ` · File: ${task.fileName}` : ''}
                      {task.fileSizeKb ? ` (${task.fileSizeKb} KB)` : ''}
                      {task.updatedAt ? ` · Updated ${formatDate(task.updatedAt)}` : ''}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pl-12 sm:pl-0">
                  <StatusBadge status={task.status} />
                  {task.category === 'Document' && task.fileName && (
                    <button
                      type="button"
                      onClick={() => setPreviewTask(task)}
                      className="btn-secondary px-3.5 py-2 text-xs"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Preview
                    </button>
                  )}
                  {task.category === 'Document' ? (
                    <label
                      className={`btn-secondary cursor-pointer px-3.5 py-2 text-xs ${
                        uploading ? 'pointer-events-none opacity-60' : ''
                      }`}
                    >
                      <Upload className="h-3.5 w-3.5" />
                      {uploading
                        ? 'Uploading…'
                        : needsResubmission
                          ? 'Upload corrected file'
                          : task.fileName
                            ? 'Replace file'
                            : 'Upload file'}
                      <input
                        type="file"
                        accept={ACCEPTED_EXTENSIONS.join(',')}
                        className="sr-only"
                        disabled={uploading}
                        onChange={(e) => handleUpload(task, e.target.files?.[0], e.target)}
                      />
                    </label>
                  ) : (
                    task.status !== 'Verified' && (
                      <button
                        type="button"
                        onClick={() => handleCheck(task.id, task.title)}
                        className="btn px-3.5 py-2 text-xs"
                      >
                        Mark Complete
                      </button>
                    )
                  )}
                </div>
              </div>

              {needsResubmission && task.rejectionReason && (
                <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-800">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <div>
                    <p className="font-semibold">Resubmission requested</p>
                    <p className="mt-0.5">{task.rejectionReason}</p>
                    <p className="mt-1 text-xs text-rose-700/80">
                      Upload a corrected document above. Your recruiter will be notified automatically.
                    </p>
                  </div>
                </div>
              )}

              {uploadErrors[task.id] && (
                <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                  {uploadErrors[task.id]}
                </p>
              )}

              {(task.reviewHistory?.length ?? 0) > 0 && (
                <details className="rounded-xl border border-brand-100 bg-brand-50/30 p-3">
                  <summary className="flex cursor-pointer items-center gap-1.5 text-xs font-bold text-brand-900/65">
                    <History className="h-3.5 w-3.5" />
                    Review &amp; upload history ({task.reviewHistory?.length})
                  </summary>
                  <ol className="mt-2.5 space-y-1.5 text-xs text-brand-900/70">
                    {[...(task.reviewHistory ?? [])].reverse().map((event, index) => (
                      <li key={`${event.action}-${event.at}-${index}`} className="flex flex-wrap gap-x-2 gap-y-0.5">
                        <span className="font-semibold text-brand-900">{event.action}</span>
                        <span>by {event.by}</span>
                        <span className="text-brand-900/45">{formatDate(event.at)}</span>
                        {event.note && (
                          <span className="w-full text-brand-900/65">“{event.note}”</span>
                        )}
                      </li>
                    ))}
                  </ol>
                </details>
              )}

              {task.category === 'Document' && (
                <p className="text-[11px] text-brand-900/45">
                  Accepted formats: PDF, JPG, PNG · Max {MAX_FILE_MB} MB. Files are stored only in this browser for the demo.
                </p>
              )}
            </article>
          );
        })}
      </div>

      <DocumentPreviewModal
        open={Boolean(previewTask)}
        onClose={() => setPreviewTask(null)}
        task={previewTask}
        candidateName={candidateProfile.name}
      />
    </div>
  );
}
