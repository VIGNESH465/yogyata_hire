import { CheckCircle2, FileText, Upload } from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import { useToast } from '../../context/ToastContext';
import { PageHeader } from '../../components/common/PageHeader';
import { StatusBadge } from '../../components/common/StatusBadge';
import { ProgressBar } from '../../components/ui/ProgressBar';
import { formatDate } from '../../utils/format';

export function CandidateOnboardingPage() {
  const { onboardingRecords, candidateProfile, updateOnboardingTask } = useAppData();
  const { showToast } = useToast();

  const record =
    onboardingRecords.find((r) => r.candidateEmail === candidateProfile.email) ??
    onboardingRecords[0];

  if (!record) return null;

  const doneCount = record.tasks.filter((t) => t.status === 'Verified' || t.status === 'Uploaded').length;
  const pct = Math.round((doneCount / Math.max(1, record.tasks.length)) * 100);

  const handleUpload = (taskId: string, title: string, file?: File) => {
    if (!file) return;
    updateOnboardingTask(record.id, taskId, { fileName: file.name, status: 'Uploaded' });
    showToast('Document uploaded', 'success', `${file.name} attached for ${title}.`);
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
      </section>

      {/* Checklist Items */}
      <div className="space-y-3">
        {record.tasks.map((task) => (
          <article
            key={task.id}
            className="yg-card flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center"
          >
            <div className="flex items-start gap-3.5">
              <span
                className={`mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl ${
                  task.status === 'Verified'
                    ? 'bg-emerald-50 text-emerald-600'
                    : task.status === 'Uploaded'
                      ? 'bg-sky-50 text-sky-600'
                      : 'bg-brand-50 text-brand-600'
                }`}
              >
                {task.status === 'Verified' ? (
                  <CheckCircle2 className="h-5 w-5" />
                ) : (
                  <FileText className="h-5 w-5" />
                )}
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h4 className="text-sm font-bold text-brand-900">{task.title}</h4>
                  {task.required && (
                    <span className="rounded bg-rose-50 px-1.5 py-0.5 text-[10px] font-bold uppercase text-rose-700">
                      Required
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-brand-900/60">
                  {task.category}
                  {task.fileName ? ` · File: ${task.fileName}` : ''}
                  {task.updatedAt ? ` · Updated ${formatDate(task.updatedAt)}` : ''}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pl-12 sm:pl-0">
              <StatusBadge status={task.status} />
              {task.category === 'Document' ? (
                <label className="btn-secondary cursor-pointer px-3.5 py-2 text-xs">
                  <Upload className="h-3.5 w-3.5" />
                  {task.fileName ? 'Replace file' : 'Upload file'}
                  <input
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png"
                    className="sr-only"
                    onChange={(e) => handleUpload(task.id, task.title, e.target.files?.[0])}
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
          </article>
        ))}
      </div>
    </div>
  );
}
