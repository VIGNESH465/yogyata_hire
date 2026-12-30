import { cn } from '../../utils/cn';

const VARIANT_MAP: Record<string, string> = {
  published: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  approved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  accepted: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  selected: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  select: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  verified: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  evaluated: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  reviewed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  passed: 'bg-emerald-50 text-emerald-700 border-emerald-200',

  shortlisted: 'bg-brand-50 text-brand-700 border-brand-200',
  shortlist: 'bg-brand-50 text-brand-700 border-brand-200',
  assessment: 'bg-brand-50 text-brand-700 border-brand-200',
  'assessment pending': 'bg-amber-50 text-amber-800 border-amber-200',
  'assessment completed': 'bg-brand-50 text-brand-700 border-brand-200',
  move_to_assessment: 'bg-brand-50 text-brand-700 border-brand-200',
  move_to_project: 'bg-brand-50 text-brand-700 border-brand-200',
  project_evaluation: 'bg-brand-50 text-brand-700 border-brand-200',
  screening: 'bg-brand-50 text-brand-700 border-brand-200',
  interview: 'bg-sky-50 text-sky-700 border-sky-200',
  assigned: 'bg-sky-50 text-sky-700 border-sky-200',
  sent: 'bg-sky-50 text-sky-700 border-sky-200',
  submitted: 'bg-brand-50 text-brand-700 border-brand-200',
  uploaded: 'bg-brand-50 text-brand-700 border-brand-200',
  scheduled: 'bg-sky-50 text-sky-700 border-sky-200',
  in_progress: 'bg-brand-50 text-brand-700 border-brand-200',
  'in progress': 'bg-brand-50 text-brand-700 border-brand-200',
  'ai screening': 'bg-brand-50 text-brand-700 border-brand-200',
  'resume screening': 'bg-brand-50 text-brand-700 border-brand-200',

  draft: 'bg-slate-100 text-slate-700 border-slate-200',
  paused: 'bg-amber-50 text-amber-800 border-amber-200',
  applied: 'bg-slate-100 text-slate-700 border-slate-200',
  'not started': 'bg-slate-100 text-slate-600 border-slate-200',
  closed: 'bg-slate-100 text-slate-600 border-slate-200',
  withdrawn: 'bg-slate-100 text-slate-600 border-slate-200',
  archived: 'bg-slate-200 text-slate-700 border-slate-300',
  expired: 'bg-slate-100 text-slate-600 border-slate-200',
  inactive: 'bg-slate-100 text-slate-600 border-slate-200',
  skipped: 'bg-slate-100 text-slate-600 border-slate-200',
  'job deadline': 'bg-sky-50 text-sky-700 border-sky-200',
  upcoming: 'bg-sky-50 text-sky-700 border-sky-200',

  pending: 'bg-amber-50 text-amber-800 border-amber-200',
  hold: 'bg-amber-50 text-amber-800 border-amber-200',
  late: 'bg-amber-50 text-amber-800 border-amber-200',
  warning: 'bg-amber-50 text-amber-800 border-amber-200',
  'due soon': 'bg-amber-50 text-amber-800 border-amber-200',
  'waiting for evaluation': 'bg-amber-50 text-amber-800 border-amber-200',
  'needs re-upload': 'bg-amber-50 text-amber-800 border-amber-200',

  rejected: 'bg-rose-50 text-rose-700 border-rose-200',
  reject: 'bg-rose-50 text-rose-700 border-rose-200',
  suspended: 'bg-rose-50 text-rose-700 border-rose-200',
  declined: 'bg-rose-50 text-rose-700 border-rose-200',
  failed: 'bg-rose-50 text-rose-700 border-rose-200',
  flagged: 'bg-rose-50 text-rose-700 border-rose-200',
  overdue: 'bg-rose-50 text-rose-700 border-rose-200',
};

function formatStatusLabel(status: string): string {
  return status
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

interface StatusBadgeProps {
  status: string;
  className?: string;
}

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const key = status.trim().toLowerCase();
  const tone = VARIANT_MAP[key] ?? 'bg-brand-50 text-brand-700 border-brand-200';
  return (
    <span
      className={cn(
        'inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold',
        tone,
        className,
      )}
    >
      {formatStatusLabel(status)}
    </span>
  );
}
