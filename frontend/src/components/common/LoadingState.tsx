export function LoadingState({ label = 'Loading data…' }: { label?: string }) {
  return (
    <div role="status" className="yg-card space-y-4 p-6">
      <div className="flex items-center gap-3">
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-brand-200 border-t-brand-600" />
        <p className="text-sm font-medium text-brand-900/70">{label}</p>
      </div>
      <div className="space-y-2.5">
        <div className="h-3.5 w-3/4 animate-pulse rounded-full bg-brand-100/80" />
        <div className="h-3.5 w-1/2 animate-pulse rounded-full bg-brand-100/80" />
        <div className="h-3.5 w-2/3 animate-pulse rounded-full bg-brand-100/60" />
      </div>
    </div>
  );
}
