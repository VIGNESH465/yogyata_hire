import { AlertTriangle } from 'lucide-react';

interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
}

export function ErrorState({
  title = 'Something went wrong',
  message,
  onRetry,
}: ErrorStateProps) {
  return (
    <div role="alert" className="yg-card border-rose-200 bg-rose-50/40 p-6 text-center">
      <div className="mx-auto grid h-11 w-11 place-items-center rounded-2xl bg-rose-100 text-rose-600">
        <AlertTriangle className="h-5 w-5" aria-hidden="true" />
      </div>
      <h3 className="mt-3 font-display text-base font-bold text-rose-950">{title}</h3>
      <p className="mt-1 text-sm text-rose-800/80">{message}</p>
      {onRetry && (
        <button type="button" onClick={onRetry} className="btn mt-4">
          Try again
        </button>
      )}
    </div>
  );
}
