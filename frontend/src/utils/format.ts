export function formatDate(value: string): string {
  if (!value) return '—';
  const normalized = value.includes('T') ? value : `${value}T00:00:00`;
  const parsed = new Date(normalized);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(value: string): string {
  if (!value) return '—';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return formatDate(value);
  return parsed.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function formatScore(score: number): string {
  return `${Math.round(score)}%`;
}

export function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

export function calculateProfileCompletion(fields: (string | string[] | undefined)[]): number {
  if (!fields.length) return 0;
  const filled = fields.filter((f) =>
    Array.isArray(f) ? f.length > 0 : Boolean(f && f.trim().length > 0),
  ).length;
  return Math.round((filled / fields.length) * 100);
}

export function getStageIndex(stage: string, allStages: string[]): number {
  const idx = allStages.indexOf(stage);
  return idx === -1 ? 0 : idx;
}
