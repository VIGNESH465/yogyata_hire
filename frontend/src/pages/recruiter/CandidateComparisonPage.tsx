import { useState } from 'react';
import { useAppData } from '../../context/AppDataContext';
import { PageHeader } from '../../components/common/PageHeader';
import { StatusBadge } from '../../components/common/StatusBadge';
import { ProgressBar } from '../../components/ui/ProgressBar';

export function CandidateComparisonPage() {
  const { applications, evaluations, jobs } = useAppData();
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

  const compared = applications.filter((a) => selectedIds.includes(a.id));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Candidate Comparison"
        subtitle="Compare up to three candidates side by side across skills, experience, and evaluation insights."
      />

      <section className="yg-card p-5">
        <p className="mb-3 text-xs font-bold uppercase tracking-wider text-brand-900/55">
          Select up to 3 candidates to compare
        </p>
        <div className="flex flex-wrap gap-2">
          {applications.map((a) => {
            const active = selectedIds.includes(a.id);
            return (
              <button
                key={a.id}
                type="button"
                onClick={() => toggle(a.id)}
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

      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {compared.map((app) => {
          const job = jobs.find((j) => j.id === app.jobId);
          const ev = evaluations.find((e) => e.applicationId === app.id);
          return (
            <article key={app.id} className="yg-card flex flex-col gap-5 p-6">
              <div className="border-b border-brand-100 pb-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-display text-lg font-extrabold text-brand-900">
                      {app.candidateName}
                    </h3>
                    <p className="text-xs text-brand-900/60">{job?.title ?? 'Role'}</p>
                  </div>
                  <StatusBadge status={app.stage} />
                </div>
              </div>

              <div className="space-y-3">
                <ProgressBar label="Resume Screening Match" value={app.screeningScore} showValue tone="brand" />
                <ProgressBar
                  label="Project Evaluation"
                  value={ev ? ev.overallScore : 0}
                  showValue
                  tone={ev ? 'emerald' : 'amber'}
                />
                {!ev && <p className="text-[11px] text-amber-700">Project evaluation pending.</p>}
              </div>

              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-brand-900/50">Experience</p>
                <p className="mt-1 text-sm font-medium text-brand-900">{app.experience}</p>
              </div>

              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-brand-900/50">Education</p>
                <p className="mt-1 text-sm text-brand-900/80">{app.education}</p>
              </div>

              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-brand-900/50">Skills</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {app.skills.map((s) => (
                    <span key={s} className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-semibold text-brand-800">
                      {s}
                    </span>
                  ))}
                </div>
              </div>

              <div className="border-t border-brand-100 pt-4 text-xs text-brand-900/75">
                <p className="font-bold text-brand-900">Key insight</p>
                <p className="mt-1">{app.screeningSummary}</p>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
