import { CheckCircle2, Clock } from 'lucide-react';
import { ApplicationStageEvent } from '../../types';
import { formatDateTime } from '../../utils/format';
import { cn } from '../../utils/cn';
import { StatusBadge } from '../common/StatusBadge';

interface ApplicationTimelineProps {
  events: ApplicationStageEvent[];
}

export function ApplicationTimeline({ events }: ApplicationTimelineProps) {
  if (events.length === 0) {
    return <p className="text-sm text-brand-900/55">No timeline updates recorded yet.</p>;
  }

  const ordered = [...events].reverse();

  return (
    <ol className="relative space-y-3 border-l border-brand-100 pl-5">
      {ordered.map((event, index) => {
        const latest = index === 0;
        return (
          <li key={`${event.stage}-${event.at}-${index}`} className="relative">
            <span
              className={cn(
                'absolute -left-[29px] top-1 grid h-5 w-5 place-items-center rounded-full border-2 border-white',
                latest ? 'bg-brand-600 text-white' : 'bg-emerald-50 text-emerald-600',
              )}
              aria-hidden="true"
            >
              {latest ? <Clock className="h-3 w-3" /> : <CheckCircle2 className="h-3 w-3" />}
            </span>
            <div
              className={cn(
                'rounded-xl border p-3.5',
                latest ? 'border-brand-200 bg-brand-50/60' : 'border-brand-100 bg-white',
              )}
            >
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={event.stage} />
                <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-brand-900/55 ring-1 ring-brand-100">
                  {event.by ?? 'System'}
                </span>
                {latest && (
                  <span className="text-[10px] font-bold uppercase tracking-wider text-brand-600">
                    Latest
                  </span>
                )}
              </div>
              <p className="mt-1.5 text-xs font-medium text-brand-900/60">{formatDateTime(event.at)}</p>
              {event.note && <p className="mt-1.5 text-sm text-brand-900/75">{event.note}</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
