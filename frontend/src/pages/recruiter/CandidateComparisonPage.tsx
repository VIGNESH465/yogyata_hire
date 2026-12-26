import type { ReactNode } from 'react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAppData } from '../../context/AppDataContext';
import { PageHeader } from '../../components/common/PageHeader';
import { StatusBadge } from '../../components/common/StatusBadge';
import { EmptyState } from '../../components/common/EmptyState';
import { ProgressBar } from '../../components/ui/ProgressBar';
import { Application } from '../../types';
import { compareSkills } from '../../utils/screening';
import { getEffectiveOfferStatus } from '../../utils/offers';
import { formatDateTime } from '../../utils/format';
import { cn } from '../../utils/cn';

function MissingValue({ children }: { children: ReactNode }) {
  return <span className="text-xs italic text-brand-900/45">{children}</span>;
}

function SkillPills({ skills, tone }: { skills: string[]; tone: 'emerald' | 'amber' }) {
  if (!skills.length) return <MissingValue>None</MissingValue>;
  return (
    <div className="flex flex-wrap gap-1.5">
      {skills.map((skill) => (
        <span
          key={skill}
          className={cn(
            'rounded-full px-2 py-0.5 text-xs font-semibold',
            tone === 'emerald' ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-800',
          )}
        >
          {skill}
        </span>
      ))}
    </div>
  );
}

export function CandidateComparisonPage() {
  const { applications, evaluations, jobs, decisions, offers } = useAppData();
  const [selectedIds, setSelectedIds] = useState<string[]>(
    applications.slice(0, 3).map((a) => a.id),
  );

  const toggle = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id)
        ? prev.filter((x) => x !== id)
        : prev.length < 3
          ? [...prev, id]
          : [...prev.slice(1), id],
    );
  };

  const compared = selectedIds
    .map((id) => applications.find((a) => a.id === id))
    .filter((app): app is Application => Boolean(app));

  const evalScoreFor = (appId: string) => {
    const ev = evaluations.find((e) => e.applicationId === appId);
    return ev ? ev.overallScore : null;
  };
  const evalScores = compared.map((app) => evalScoreFor(app.id));
  const bestEvalScore = Math.max(...evalScores.filter((s): s is number => s !== null), -1);
  const hasBestEval = evalScores.some((s) => s !== null);
  const bestScreening = Math.max(...compared.map((app) => app.screeningScore), -1);

  const renderRow = (label: string, render: (app: Application) => ReactNode) => (
    <tr className="border-b border-brand-100 last:border-b-0">
      <th
        scope="row"
        className="sticky left-0 z-10 w-40 min-w-[9.5rem] bg-brand-50/80 px-4 py-4 text-left align-top text-xs font-bold uppercase tracking-wider text-brand-900/65 sm:w-44"
      >
        {label}
      </th>
      {compared.map((app) => (
        <td key={app.id} className="min-w-[13.5rem] px-4 py-4 align-top text-sm text-brand-900/85">
          {render(app)}
        </td>
      ))}
    </tr>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Candidate Comparison"
        subtitle="Compare up to three candidates side by side across skills, experience, and evaluation insights."
      />

      <section className="yg-card p-5">
        <p className="mb-3 text-xs font-bold uppercase tracking-wider text-brand-900/55">
          Select up to 3 candidates to compare ({compared.length} selected)
        </p>
        <div className="flex flex-wrap gap-2">
          {applications.map((a) => {
            const active = selectedIds.includes(a.id);
            return (
              <button
                key={a.id}
                type="button"
                onClick={() => toggle(a.id)}
                aria-pressed={active}
                className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all ${
                  active
                    ? 'border-brand-600 bg-brand-600 text-white shadow-sm'
                    : 'border-brand-200 bg-white text-brand-900/75 hover:border-brand-400'
                }`}
              >
                {a.candidateName} ({a.screeningScore}%)
              </button>
            );
          })}
        </div>
      </section>

      {compared.length === 0 ? (
        <EmptyState
          title="No candidates selected"
          description="Choose up to three candidates above to build a side-by-side comparison table."
        />
      ) : (
        <div className="yg-card overflow-hidden">
          <div
            className="yg-scroll-thin overflow-x-auto focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
            tabIndex={0}
            role="region"
            aria-label="Candidate comparison table. Scroll horizontally to see all selected candidates."
          >
            <table className="w-full border-collapse text-left">
              <caption className="sr-only">
                Side-by-side comparison of {compared.map((app) => app.candidateName).join(', ')}
              </caption>
              <thead>
                <tr className="border-b border-brand-200 bg-brand-50/50">
                  <th
                    scope="col"
                    className="sticky left-0 z-10 w-40 min-w-[9.5rem] bg-brand-50 px-4 py-4 text-left text-xs font-bold uppercase tracking-wider text-brand-900/65 sm:w-44"
                  >
                    Criteria
                  </th>
                  {compared.map((app) => (
                    <th key={app.id} scope="col" className="min-w-[13.5rem] px-4 py-4 align-top">
                      <Link
                        to={`/recruiter/candidates/${app.id}`}
                        className="font-display text-base font-extrabold text-brand-900 hover:text-brand-600 hover:underline"
                      >
                        {app.candidateName}
                      </Link>
                      <p className="mt-0.5 text-xs font-medium text-brand-900/55">{app.candidateEmail}</p>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {renderRow('Role', (app) => {
                  const job = jobs.find((j) => j.id === app.jobId);
                  return <span className="font-medium">{job?.title ?? 'Role'}</span>;
                })}

                {renderRow('Current stage', (app) => <StatusBadge status={app.stage} />)}

                {renderRow('Screening score', (app) => {
                  const best = app.screeningScore === bestScreening && compared.length > 1;
                  return (
                    <div>
                      <ProgressBar
                        label={best ? 'Highest match' : 'Resume screening match'}
                        value={app.screeningScore}
                        showValue
                        tone={app.screeningScore >= 85 ? 'emerald' : 'brand'}
                      />
                      <p className="mt-1 text-xs text-brand-900/60">Applied {app.appliedAt}</p>
                    </div>
                  );
                })}

                {renderRow('Matched skills', (app) => {
                  const job = jobs.find((j) => j.id === app.jobId);
                  const { matched } = compareSkills(job?.skills ?? [], app.skills);
                  return <SkillPills skills={matched} tone="emerald" />;
                })}

                {renderRow('Missing skills', (app) => {
                  const job = jobs.find((j) => j.id === app.jobId);
                  const { missing } = compareSkills(job?.skills ?? [], app.skills);
                  return missing.length ? (
                    <SkillPills skills={missing} tone="amber" />
                  ) : (
                    <span className="text-xs text-emerald-700">All required skills listed</span>
                  );
                })}

                {renderRow('Experience', (app) => <span>{app.experience}</span>)}

                {renderRow('Education & location', (app) => (
                  <div>
                    <p>{app.education}</p>
                    <p className="mt-1 text-xs text-brand-900/60">{app.location}</p>
                  </div>
                ))}

                {renderRow('Project evaluation', (app) => {
                  const ev = evaluations.find((e) => e.applicationId === app.id);
                  if (!ev) return <MissingValue>Not evaluated</MissingValue>;
                  const best = ev.overallScore === bestEvalScore && hasBestEval && compared.length > 1;
                  return (
                    <div>
                      <p className="text-lg font-extrabold text-brand-900">
                        {ev.overallScore}%
                        {best && (
                          <span className="ml-2 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-700">
                            Highest
                          </span>
                        )}
                      </p>
                      <p className="mt-1 line-clamp-2 text-xs text-brand-900/65">{ev.summary}</p>
                      <p className="mt-1 text-[11px] text-brand-900/45">Evaluated {ev.evaluatedAt}</p>
                    </div>
                  );
                })}

                {renderRow('Test results', (app) => {
                  const ev = evaluations.find((e) => e.applicationId === app.id);
                  if (!ev || !ev.testResults?.length) return <MissingValue>Not available</MissingValue>;
                  const count = (status: string) =>
                    ev.testResults.filter((t) => t.status === status).length;
                  return (
                    <div className="flex flex-wrap gap-1.5 text-xs">
                      <span className="rounded-full bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-800">
                        {count('Passed')} passed
                      </span>
                      <span className="rounded-full bg-rose-50 px-2 py-0.5 font-semibold text-rose-800">
                        {count('Failed')} failed
                      </span>
                      <span className="rounded-full bg-amber-50 px-2 py-0.5 font-semibold text-amber-800">
                        {count('Warning')} warning
                      </span>
                      {count('Skipped') > 0 && (
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 font-semibold text-slate-700">
                          {count('Skipped')} skipped
                        </span>
                      )}
                    </div>
                  );
                })}

                {renderRow('Latest decision', (app) => {
                  const decision = [...decisions]
                    .filter((d) => d.applicationId === app.id)
                    .sort((a, b) => new Date(b.decidedAt).getTime() - new Date(a.decidedAt).getTime())[0];
                  if (!decision) return <MissingValue>No decision yet</MissingValue>;
                  return (
                    <div>
                      <StatusBadge status={decision.outcome} />
                      <p className="mt-1.5 text-xs text-brand-900/75">{decision.reason}</p>
                      <p className="mt-1 text-[11px] text-brand-900/45">{formatDateTime(decision.decidedAt)}</p>
                    </div>
                  );
                })}

                {renderRow('Offer status', (app) => {
                  const offer = offers.find((o) => o.applicationId === app.id);
                  if (!offer) return <MissingValue>No offer</MissingValue>;
                  return (
                    <div>
                      <StatusBadge status={getEffectiveOfferStatus(offer)} />
                      <p className="mt-1.5 text-xs text-brand-900/65">{offer.compensation}</p>
                    </div>
                  );
                })}

                {renderRow('Key insight', (app) => (
                  <p className="text-xs leading-relaxed text-brand-900/75">{app.screeningSummary}</p>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
