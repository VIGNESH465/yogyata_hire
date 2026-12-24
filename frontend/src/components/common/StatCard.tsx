import type { LucideIcon } from 'lucide-react';
import { Link } from 'react-router-dom';
import { cn } from '../../utils/cn';

interface StatCardProps {
  label: string;
  value: string | number;
  hint?: string;
  icon: LucideIcon;
  to?: string;
  tone?: 'brand' | 'emerald' | 'amber' | 'indigo';
  className?: string;
}

const TONE_MAP = {
  brand: 'bg-brand-50 text-brand-600',
  emerald: 'bg-emerald-50 text-emerald-600',
  amber: 'bg-amber-50 text-amber-600',
  indigo: 'bg-sky-50 text-sky-600',
};

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  to,
  tone = 'brand',
  className,
}: StatCardProps) {
  const content = (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-sm font-medium text-brand-900/65">{label}</p>
        <p className="mt-2 font-display text-3xl font-extrabold tracking-tight text-brand-900">
          {value}
        </p>
        {hint && <p className="mt-1.5 text-xs text-brand-900/55">{hint}</p>}
      </div>
      <div className={cn('grid h-11 w-11 shrink-0 place-items-center rounded-xl', TONE_MAP[tone])}>
        <Icon className="h-5 w-5" aria-hidden="true" />
      </div>
    </div>
  );

  const classes = cn('yg-card p-5 block', to && 'hover:border-brand-300 hover:shadow-card', className);
  return to ? (
    <Link to={to} className={classes}>
      {content}
    </Link>
  ) : (
    <div className={classes}>{content}</div>
  );
}
