import { cn } from '../../utils/cn';

const VARIANT_MAP: Record<string, string> = {
  Published: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Accepted: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Selected: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Verified: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Evaluated: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Reviewed: 'bg-emerald-50 text-emerald-700 border-emerald-200',

  Shortlisted: 'bg-brand-50 text-brand-700 border-brand-200',
  Assessment: 'bg-brand-50 text-brand-700 border-brand-200',
  'Assessment Pending': 'bg-amber-50 text-amber-800 border-amber-200',
  'Assessment Completed': 'bg-brand-50 text-brand-700 border-brand-200',
  Interview: 'bg-sky-50 text-sky-700 border-sky-200',
  Uploaded: 'bg-brand-50 text-brand-700 border-brand-200',
  Scheduled: 'bg-sky-50 text-sky-700 border-sky-200',
  'In Progress': 'bg-brand-50 text-brand-700 border-brand-200',
  'AI Screening': 'bg-brand-50 text-brand-700 border-brand-200',
  'Resume Screening': 'bg-brand-50 text-brand-700 border-brand-200',

  Draft: 'bg-slate-100 text-slate-700 border-slate-200',
  Paused: 'bg-amber-50 text-amber-800 border-amber-200',
  Applied: 'bg-slate-100 text-slate-700 border-slate-200',
  'Not Started': 'bg-slate-100 text-slate-600 border-slate-200',
  Closed: 'bg-slate-100 text-slate-600 border-slate-200',
  Withdrawn: 'bg-slate-100 text-slate-600 border-slate-200',
  Archived: 'bg-slate-200 text-slate-700 border-slate-300',
  Expired: 'bg-slate-100 text-slate-600 border-slate-200',
  Passed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Failed: 'bg-rose-50 text-rose-700 border-rose-200',
  Warning: 'bg-amber-50 text-amber-800 border-amber-200',
  Skipped: 'bg-slate-100 text-slate-600 border-slate-200',
  'Due soon': 'bg-amber-50 text-amber-800 border-amber-200',
  Upcoming: 'bg-sky-50 text-sky-700 border-sky-200',
  Overdue: 'bg-rose-50 text-rose-700 border-rose-200',
  'Pending review': 'bg-brand-50 text-brand-700 border-brand-200',
  'Job deadline': 'bg-sky-50 text-sky-700 border-sky-200',

  Pending: 'bg-amber-50 text-amber-800 border-amber-200',
  Hold: 'bg-amber-50 text-amber-800 border-amber-200',
  'Waiting for evaluation': 'bg-amber-50 text-amber-800 border-amber-200',
  'Needs re-upload': 'bg-amber-50 text-amber-800 border-amber-200',

  Rejected: 'bg-rose-50 text-rose-700 border-rose-200',
  Declined: 'bg-rose-50 text-rose-700 border-rose-200',
  Flagged: 'bg-rose-50 text-rose-700 border-rose-200',
};

interface StatusBadgeProps {
  status: string;
  className?: string;
}

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const tone = VARIANT_MAP[status] ?? 'bg-brand-50 text-brand-700 border-brand-200';
  return (
    <span
      className={cn(
        'inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold',
        tone,
        className,
      )}
    >
      {status}
    </span>
  );
}
