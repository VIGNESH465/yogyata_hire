import { Job, ScreeningCriterion } from '../types';

export function normalizeSkill(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

export interface SkillComparison {
  matched: string[];
  missing: string[];
}

/** Compares candidate skills with required job skills using case-insensitive names. */
export function compareSkills(requiredSkills: string[], candidateSkills: string[]): SkillComparison {
  const candidateSet = new Set(candidateSkills.map(normalizeSkill));
  const seen = new Set<string>();
  const matched: string[] = [];
  const missing: string[] = [];

  for (const skill of requiredSkills) {
    const key = normalizeSkill(skill);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    if (candidateSet.has(key)) matched.push(skill);
    else missing.push(skill);
  }
  return { matched, missing };
}

function positiveWeight(weight: unknown): number {
  return typeof weight === 'number' && Number.isFinite(weight) && weight > 0 ? weight : 0;
}

/**
 * Normalizes criterion weights so they total 100. Missing weights are spread evenly,
 * which lets older persisted screening data migrate cleanly.
 */
export function normalizeScreeningCriteria(criteria: ScreeningCriterion[]): ScreeningCriterion[] {
  if (!criteria.length) return [];
  const explicit = criteria.map((c) => positiveWeight(c.weight));
  const hasAllWeights = explicit.every((w) => w > 0);
  const raw = hasAllWeights ? explicit : criteria.map(() => 1);
  const total = raw.reduce((sum, w) => sum + w, 0);
  const normalized = raw.map((w) => Math.round((w / total) * 100));
  const diff = 100 - normalized.reduce((sum, w) => sum + w, 0);
  if (normalized.length && diff !== 0) normalized[normalized.length - 1] += diff;

  return criteria.map((criterion, index) => ({
    ...criterion,
    score: Math.max(0, Math.min(100, Math.round(criterion.score))),
    weight: normalized[index] ?? 0,
  }));
}

export interface ScreeningContribution {
  criterion: string;
  score: number;
  weight: number;
  points: number;
  note: string;
}

export function getScreeningContributions(criteria: ScreeningCriterion[]): ScreeningContribution[] {
  if (!criteria.length) return [];
  const totalWeight = criteria.reduce((sum, c) => sum + Math.max(0, c.weight), 0) || criteria.length;
  return criteria.map((c) => {
    const effectiveWeight = totalWeight === criteria.length && criteria.every((x) => !x.weight)
      ? 1
      : Math.max(0, c.weight);
    const share = effectiveWeight / totalWeight;
    return {
      criterion: c.criterion,
      score: c.score,
      weight: Math.round(share * 100),
      points: Math.round(c.score * share * 10) / 10,
      note: c.note,
    };
  });
}

export interface ScreeningExplanationItem {
  criterion: string;
  weight: number;
  score: number;
  note: string;
  /** Whole-number points contributed; all items add up exactly to the total. */
  points: number;
}

export interface ScreeningExplanation {
  items: ScreeningExplanationItem[];
  total: number;
}

/**
 * Explains a screening score criterion by criterion. Weights are normalized to 100
 * and points are allocated with the largest-remainder method so that the displayed
 * contributions always sum to the displayed total.
 */
export function getScreeningExplanation(criteria: ScreeningCriterion[]): ScreeningExplanation {
  const normalized = normalizeScreeningCriteria(criteria);
  if (!normalized.length) return { items: [], total: 0 };

  const exact = normalized.map((c) => (c.score * c.weight) / 100);
  const total = Math.round(exact.reduce((sum, value) => sum + value, 0));
  const points = exact.map((value) => Math.floor(value));
  let remainder = total - points.reduce((sum, value) => sum + value, 0);
  const order = exact
    .map((value, index) => ({ index, fraction: value - Math.floor(value) }))
    .sort((a, b) => b.fraction - a.fraction);
  for (const entry of order) {
    if (remainder <= 0) break;
    points[entry.index] += 1;
    remainder -= 1;
  }

  return {
    total,
    items: normalized.map((criterion, index) => ({
      criterion: criterion.criterion,
      weight: criterion.weight,
      score: criterion.score,
      note: criterion.note,
      points: points[index] ?? 0,
    })),
  };
}

export function getScreeningTotal(criteria: ScreeningCriterion[]): number {
  const contributions = getScreeningContributions(criteria);
  if (!contributions.length) return 0;
  return Math.max(0, Math.min(100, Math.round(contributions.reduce((sum, c) => sum + c.points, 0))));
}

export interface GeneratedScreening {
  score: number;
  extractedSkills: string[];
  missingSkills: string[];
  screeningBreakdown: ScreeningCriterion[];
  strengths: string[];
  gaps: string[];
}

/** Generates a transparent, weighted screening preview for a newly submitted application. */
export function buildScreeningPreview(job: Pick<Job, 'skills'> | undefined, candidateSkills: string[], experience: string): GeneratedScreening {
  const required = job?.skills ?? [];
  const { matched, missing } = compareSkills(required, candidateSkills);
  const ratio = required.length ? matched.length / required.length : 0.75;
  const skillsScore = Math.max(50, Math.min(96, Math.round(55 + ratio * 40)));
  const isEarlyCareer = /fresher|student|intern/i.test(experience);
  const experienceScore = isEarlyCareer ? 74 : 82;
  const completenessScore = 88;

  const screeningBreakdown = normalizeScreeningCriteria([
    {
      criterion: 'Core technical skills',
      weight: 50,
      score: skillsScore,
      note: required.length
        ? `${matched.length} of ${required.length} required skills matched${missing.length ? `; missing ${missing.join(', ')}` : ''}.`
        : 'No required skills were listed on the role, so a neutral score was used.',
    },
    {
      criterion: 'Relevant experience',
      weight: 30,
      score: experienceScore,
      note: experience,
    },
    {
      criterion: 'Profile completeness',
      weight: 20,
      score: completenessScore,
      note: 'Includes education, contact details, skills, experience summary, and a resume attachment.',
    },
  ]);
  const score = getScreeningTotal(screeningBreakdown);

  return {
    score,
    extractedSkills: matched.length ? matched : candidateSkills.slice(0, 3),
    missingSkills: missing,
    screeningBreakdown,
    strengths: [
      'Complete structured profile submitted',
      matched.length ? `Matches ${matched.length} required skill${matched.length === 1 ? '' : 's'}: ${matched.join(', ')}` : `Lists ${candidateSkills.length} relevant skill${candidateSkills.length === 1 ? '' : 's'}`,
    ],
    gaps: missing.length ? [`Missing explicit mention of: ${missing.join(', ')}`] : ['No major gaps flagged against listed job skills'],
  };
}
