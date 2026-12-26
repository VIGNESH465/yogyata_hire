export function parseDateValue(value?: string | null): Date | null {
  if (!value) return null;
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00` : value;
  const parsed = new Date(normalized);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function daysUntilDate(value?: string | null, now: Date = new Date()): number | null {
  const target = parseDateValue(value);
  if (!target) return null;
  const diff = startOfDay(target).getTime() - startOfDay(now).getTime();
  return Math.round(diff / 86_400_000);
}

export type DeadlineState = 'Overdue' | 'Due soon' | 'Upcoming' | 'None';

export interface DeadlineInfo {
  days: number | null;
  label: string;
  state: DeadlineState;
  shortLabel: string;
}

export function getDeadlineInfo(value?: string | null, now: Date = new Date()): DeadlineInfo {
  const days = daysUntilDate(value, now);
  if (days === null) {
    return { days: null, label: 'No deadline', shortLabel: 'No deadline', state: 'None' };
  }
  if (days < 0) {
    const overdue = Math.abs(days);
    return {
      days,
      label: `Overdue by ${overdue} day${overdue === 1 ? '' : 's'}`,
      shortLabel: 'Overdue',
      state: 'Overdue',
    };
  }
  if (days === 0) {
    return { days, label: 'Due today', shortLabel: 'Due today', state: 'Due soon' };
  }
  const dayLabel = `${days} day${days === 1 ? '' : 's'}`;
  if (days <= 7) {
    return { days, label: `Due in ${dayLabel}`, shortLabel: 'Due soon', state: 'Due soon' };
  }
  return {
    days,
    label: `In ${dayLabel}`,
    shortLabel: 'Upcoming',
    state: 'Upcoming',
  };
}

/** Converts a loosely formatted date into an ISO string while retaining a usable fallback. */
export function toIsoString(value?: string | null): string {
  const parsed = parseDateValue(value);
  return parsed ? parsed.toISOString() : new Date().toISOString();
}
