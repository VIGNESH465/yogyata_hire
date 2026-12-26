import { useEffect, useState } from 'react';
import { AlertCircle, Download, FileText } from 'lucide-react';
import { Modal } from '../common/Modal';
import { StatusBadge } from '../common/StatusBadge';
import { OnboardingTask } from '../../types';
import { loadDocument } from '../../utils/fileStore';
import { formatDate } from '../../utils/format';

interface DocumentPreviewModalProps {
  open: boolean;
  onClose: () => void;
  task: OnboardingTask | null;
  candidateName: string;
}

type PreviewKind = 'pdf' | 'image' | 'other';

function kindFromType(type: string, name: string): PreviewKind {
  const lowered = `${type} ${name}`.toLowerCase();
  if (lowered.includes('pdf')) return 'pdf';
  if (/\.(png|jpe?g|gif|webp|bmp)\b/.test(lowered) || type.startsWith('image/')) return 'image';
  return 'other';
}

export function DocumentPreviewModal({ open, onClose, task, candidateName }: DocumentPreviewModalProps) {
  const [loading, setLoading] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [kind, setKind] = useState<PreviewKind>('pdf');
  const [hasOriginal, setHasOriginal] = useState(false);

  useEffect(() => {
    if (!open || !task) return;
    let cancelled = false;
    let objectUrl: string | null = null;
    setPreviewUrl(null);
    setHasOriginal(false);
    setKind(kindFromType(task.fileType ?? '', task.fileName ?? ''));

    if (!task.fileId) {
      setLoading(false);
      return;
    }

    setLoading(true);
    loadDocument(task.fileId)
      .then((doc) => {
        if (cancelled) return;
        if (!doc) {
          setLoading(false);
          return;
        }
        objectUrl = URL.createObjectURL(doc.blob);
        setPreviewUrl(objectUrl);
        setKind(kindFromType(doc.type || task.fileType || '', doc.name || task.fileName || ''));
        setHasOriginal(true);
        setLoading(false);
      })
      .catch(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [open, task]);

  if (!task) return null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Document preview"
      subtitle={`${candidateName} · ${task.title}`}
      size="xl"
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-brand-100 bg-brand-50/50 p-3.5 text-xs text-brand-900/70">
          <span className="inline-flex items-center gap-1.5 font-semibold text-brand-900">
            <FileText className="h-3.5 w-3.5 text-brand-600" />
            {task.fileName ?? 'No file uploaded'}
          </span>
          {task.fileType && <span>{task.fileType}</span>}
          {typeof task.fileSizeKb === 'number' && <span>{task.fileSizeKb} KB</span>}
          {task.updatedAt && <span>Updated {formatDate(task.updatedAt)}</span>}
          <StatusBadge status={task.status} />
        </div>

        {task.status === 'Needs re-upload' && task.rejectionReason && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <p className="font-semibold">Resubmission requested</p>
              <p className="mt-0.5">{task.rejectionReason}</p>
            </div>
          </div>
        )}

        {loading ? (
          <div className="grid h-64 place-items-center rounded-xl border border-brand-100 text-sm text-brand-900/60">
            Loading document…
          </div>
        ) : hasOriginal && previewUrl ? (
          kind === 'image' ? (
            <div className="grid max-h-[65vh] place-items-center overflow-auto rounded-xl border border-brand-100 bg-slate-50 p-3">
              <img src={previewUrl} alt={`${task.title} preview`} className="max-h-[60vh] w-auto rounded-lg" />
            </div>
          ) : kind === 'pdf' ? (
            <iframe
              src={previewUrl}
              title={`${task.title} PDF preview`}
              className="h-[65vh] w-full rounded-xl border border-brand-100 bg-white"
            />
          ) : (
            <div className="rounded-xl border border-brand-100 bg-slate-50 p-6 text-center text-sm text-brand-900/70">
              <p>This file type cannot be previewed in the browser.</p>
              <a href={previewUrl} download={task.fileName} className="btn-secondary mt-3 px-4 py-2 text-xs">
                <Download className="h-3.5 w-3.5" />
                Download file
              </a>
            </div>
          )
        ) : (
          <div>
            <div className="relative overflow-hidden rounded-xl border border-dashed border-brand-300 bg-white p-6">
              <div className="pointer-events-none absolute right-4 top-4 rotate-6 rounded-lg border-2 border-amber-400 px-3 py-1 text-[10px] font-extrabold uppercase tracking-widest text-amber-600 opacity-80">
                Sample preview
              </div>
              <p className="text-[11px] font-bold uppercase tracking-widest text-brand-500">Yogyata demo document</p>
              <h4 className="mt-1 font-display text-xl font-extrabold text-brand-900">{task.title}</h4>
              <p className="mt-0.5 text-xs text-brand-900/55">Candidate: {candidateName}</p>
              <div className="mt-5 space-y-2.5" aria-hidden="true">
                <div className="h-2.5 w-3/4 rounded bg-brand-100" />
                <div className="h-2.5 w-full rounded bg-brand-50" />
                <div className="h-2.5 w-5/6 rounded bg-brand-50" />
                <div className="h-2.5 w-2/3 rounded bg-brand-50" />
                <div className="h-2.5 w-1/2 rounded bg-brand-50" />
              </div>
              <p className="mt-5 text-xs leading-relaxed text-brand-900/60">
                The original file contents for this seeded demo record are not stored in the browser. Only its
                metadata is shown:
                {task.fileName ? ` ${task.fileName}` : ' no file name'}.
                {task.fileSizeKb ? ` Approx. ${task.fileSizeKb} KB.` : ''} Documents uploaded from the candidate
                portal open as the real preview here.
              </p>
            </div>
          </div>
        )}

        {(task.reviewHistory?.length ?? 0) > 0 && (
          <details className="rounded-xl border border-brand-100 bg-white p-3.5">
            <summary className="cursor-pointer text-xs font-bold uppercase tracking-wider text-brand-900/60">
              Review history ({task.reviewHistory?.length})
            </summary>
            <ol className="mt-3 space-y-2 text-xs">
              {[...(task.reviewHistory ?? [])].reverse().map((event, index) => (
                <li key={`${event.action}-${event.at}-${index}`} className="flex flex-wrap items-center gap-2 text-brand-900/70">
                  <StatusBadge
                    status={
                      event.action === 'Verified'
                        ? 'Verified'
                        : event.action === 'Rejected'
                          ? 'Rejected'
                          : event.action === 'Uploaded'
                            ? 'Uploaded'
                            : 'Pending'
                    }
                  />
                  <span className="font-semibold text-brand-900">{event.action}</span>
                  <span>by {event.by}</span>
                  <span className="text-brand-900/45">{formatDate(event.at)}</span>
                  {event.note && <span className="w-full text-brand-900/70">“{event.note}”</span>}
                </li>
              ))}
            </ol>
          </details>
        )}
      </div>
    </Modal>
  );
}
