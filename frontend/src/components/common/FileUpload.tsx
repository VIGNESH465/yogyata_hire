import { useRef, useState } from 'react';
import { UploadCloud, FileText, X } from 'lucide-react';
import { cn } from '../../utils/cn';

interface FileUploadProps {
  label: string;
  accept: string;
  maxSizeMb?: number;
  helperText?: string;
  selectedFile?: File | null;
  onSelect: (file: File | null) => void;
  error?: string;
}

export function FileUpload({
  label,
  accept,
  maxSizeMb = 20,
  helperText,
  selectedFile,
  onSelect,
  error,
}: FileUploadProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [localError, setLocalError] = useState('');

  const validateAndPick = (file?: File) => {
    if (!file) return;
    const allowed = accept
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    const ext = `.${file.name.split('.').pop()?.toLowerCase() ?? ''}`;
    if (allowed.length && !allowed.includes(ext)) {
      setLocalError(`Unsupported file type. Allowed: ${allowed.join(', ')}`);
      onSelect(null);
      return;
    }
    if (file.size > maxSizeMb * 1024 * 1024) {
      setLocalError(`File exceeds the ${maxSizeMb} MB limit.`);
      onSelect(null);
      return;
    }
    setLocalError('');
    onSelect(file);
  };

  const shownError = error || localError;

  return (
    <div>
      <p className="mb-1.5 text-sm font-semibold text-brand-900">{label}</p>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          validateAndPick(e.dataTransfer.files?.[0]);
        }}
        onClick={() => inputRef.current?.click()}
        className={cn(
          'flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-6 text-center transition-all',
          dragging
            ? 'border-brand-600 bg-brand-50'
            : shownError
              ? 'border-rose-300 bg-rose-50/40'
              : 'border-brand-200 bg-brand-50/50 hover:border-brand-400 hover:bg-brand-50',
        )}
      >
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          className="sr-only"
          onChange={(e) => {
            validateAndPick(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
        <div className="grid h-11 w-11 place-items-center rounded-xl bg-white text-brand-600 shadow-sm">
          <UploadCloud className="h-5 w-5" aria-hidden="true" />
        </div>
        <p className="mt-3 text-sm font-semibold text-brand-900">
          Click to browse or drag and drop
        </p>
        <p className="mt-1 text-xs text-brand-900/60">
          {helperText ?? `Accepted formats: ${accept} · Max ${maxSizeMb} MB`}
        </p>
      </div>

      {selectedFile && (
        <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-brand-200 bg-white px-3.5 py-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <FileText className="h-4 w-4 shrink-0 text-brand-600" />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-brand-900">{selectedFile.name}</p>
              <p className="text-xs text-brand-900/55">
                {Math.max(1, Math.round(selectedFile.size / 1024))} KB
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelect(null);
            }}
            aria-label="Remove file"
            className="rounded-lg p-1 text-brand-900/50 hover:bg-rose-50 hover:text-rose-600"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {shownError && (
        <p role="alert" className="mt-2 text-xs font-medium text-rose-600">
          {shownError}
        </p>
      )}
    </div>
  );
}
