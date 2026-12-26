import { getDeadlineInfo } from '../../utils/dates';
import { formatDate } from '../../utils/format';
import { cn } from '../../utils/cn';
import { StatusBadge } from './StatusBadge';

interface DeadlineBadgeProps {
  date?: string | null;
  prefix?: string;
  showDate?: boolean;
  compact?: boolean;
  className?: string;
}

export function DeadlineBadge({
  date,
  prefix = 'Due',
  showDate = true,
  compact = false,
  className,
}: DeadlineBadgeProps) {
  const info = getDeadlineInfo(date);
  if (info.state === 'None') {
    return <span className={cn('text-xs text-brand-900/50', className)}>No deadline</span>;
  }

  return (
    <span className={cn('inline-flex flex-wrap items-center gap-1.5 text-xs text-brand-900/65', className)}>
      <StatusBadge status={info.state} />
      {!compact && (
        <span className="font-medium">
          {showDate ? `${prefix} ${formatDate(date ?? '')}` : info.label}
        </span>
      )}
      {showDate && !compact && <span className="text-brand-900/45">· {info.label}</span>}
    </span>
  );
}
