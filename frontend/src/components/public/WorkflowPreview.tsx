import type { ReactNode } from 'react';
import { Check, CheckCircle2, Circle, Clock, Upload } from 'lucide-react';
import type { WorkflowStageId } from '../../data/publicContent';

function PreviewFrame({
  title,
  tag,
  children,
}: {
  title: string;
  tag: string;
  children: ReactNode;
}) {
  return (
    <div className="overflow-hidden rounded-2xl border border-brand-100 bg-white shadow-soft">
      <div className="flex items-center justify-between gap-3 border-b border-brand-100 bg-white px-4 py-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex shrink-0 gap-1" aria-hidden="true">
            <span className="h-2 w-2 rounded-full bg-brand-200" />
            <span className="h-2 w-2 rounded-full bg-brand-300" />
            <span className="h-2 w-2 rounded-full bg-brand-500" />
          </span>
          <span className="truncate text-xs font-bold text-brand-950">{title}</span>
        </div>
        <span className="shrink-0 rounded-full bg-brand-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-brand-700">
          {tag}
        </span>
      </div>
      <div className="p-4 sm:p-5">{children}</div>
    </div>
  );
}

function ApplicationPreview() {
  const steps = [
    { label: 'Application submitted', state: 'done' },
    { label: 'Resume under review', state: 'current' },
    { label: 'Shortlisting', state: 'upcoming' },
  ] as const;

  return (
    <PreviewFrame title="Applicant Portal" tag="Applications">
      <div className="grid gap-3 sm:grid-cols-[1.05fr_0.95fr]">
        <div className="rounded-xl border border-brand-100 bg-white p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-bold text-brand-950">Frontend Developer</p>
              <p className="mt-0.5 text-[11px] text-brand-900/55">
                React · TypeScript · Full-time
              </p>
            </div>
            <span className="rounded-lg bg-brand-600 px-2.5 py-1 text-[10px] font-semibold text-white">
              Apply
            </span>
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {['React', 'TypeScript', 'Tailwind CSS'].map((skill) => (
              <span
                key={skill}
                className="rounded-full border border-brand-100 bg-brand-50/70 px-2 py-0.5 text-[10px] font-medium text-brand-800"
              >
                {skill}
              </span>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-brand-100 bg-brand-50/50 p-4">
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-brand-600">
            Application progress
          </p>
          <ul className="mt-3 space-y-2.5">
            {steps.map((step, index) => (
              <li key={step.label} className="flex items-center gap-2 text-xs">
                {index === 0 ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-brand-600" />
                ) : index === 1 ? (
                  <Clock className="h-4 w-4 shrink-0 text-brand-500" />
                ) : (
                  <Circle className="h-4 w-4 shrink-0 text-brand-300" />
                )}
                <span
                  className={
                    step.state === 'upcoming'
                      ? 'text-brand-900/45'
                      : step.state === 'current'
                        ? 'font-semibold text-brand-800'
                        : 'text-brand-900/65'
                  }
                >
                  {step.label}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </PreviewFrame>
  );
}

function ShortlistingPreview() {
  const candidates = [
    { name: 'Aarav Nair', score: 89 },
    { name: 'Karthik Iyer', score: 82 },
    { name: 'Meera Krishnan', score: 76 },
  ];

  return (
    <PreviewFrame title="AI Resume Shortlisting" tag="Decision support">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-brand-100 bg-white p-4">
          <p className="text-xs font-bold text-brand-950">Parsed resume snapshot</p>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {['React', 'TypeScript', 'Tailwind CSS', 'Vite', 'REST APIs', 'Git'].map((skill) => (
              <span
                key={skill}
                className="rounded-full border border-brand-100 bg-brand-50/70 px-2 py-0.5 text-[10px] font-medium text-brand-800"
              >
                {skill}
              </span>
            ))}
          </div>
          <div className="mt-3 rounded-lg bg-brand-50/70 p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-brand-600">
              Qualification summary
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-brand-900/65">
              Strong alignment with React, TypeScript and responsive UI delivery.
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-brand-100 bg-white p-4">
          <p className="text-xs font-bold text-brand-950">Candidate ranking · Frontend Developer</p>
          <ul className="mt-3 space-y-3">
            {candidates.map((candidate) => (
              <li key={candidate.name}>
                <div className="flex items-center justify-between gap-3 text-[11px]">
                  <span className="font-semibold text-brand-900/80">{candidate.name}</span>
                  <span className="font-display text-xs font-bold text-brand-700">
                    {candidate.score}%
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-brand-100">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-brand-600 to-brand-400"
                    style={{ width: `${candidate.score}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </PreviewFrame>
  );
}

function AssessmentPreview() {
  return (
    <PreviewFrame title="Practical Assessment" tag="Project brief">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-brand-100 bg-white p-4">
          <span className="inline-flex rounded-md bg-brand-50 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-brand-700">
            Real-world brief
          </span>
          <p className="mt-2.5 text-sm font-bold text-brand-950">Task Tracker Web Application</p>
          <p className="mt-1 text-[11px] leading-relaxed text-brand-900/65">
            Build a responsive task manager with filtering, persistence, and a clear README.
          </p>
          <ul className="mt-3 space-y-1.5 text-[11px] text-brand-900/65">
            <li className="flex items-start gap-1.5">
              <Check className="mt-0.5 h-3 w-3 shrink-0 text-brand-600" />
              Responsive mobile and desktop layouts
            </li>
            <li className="flex items-start gap-1.5">
              <Check className="mt-0.5 h-3 w-3 shrink-0 text-brand-600" />
              Setup steps and architecture notes in the README
            </li>
          </ul>
        </div>

        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-brand-300 bg-brand-50/50 p-5 text-center">
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-white text-brand-600 shadow-soft">
            <Upload className="h-5 w-5" />
          </span>
          <p className="mt-3 text-xs font-bold text-brand-950">aarav-task-tracker.zip</p>
          <p className="mt-1 text-[11px] text-brand-900/55">
            1.4 MB · Excludes node_modules
          </p>
          <span className="mt-3 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold text-emerald-700">
            <Check className="h-3 w-3" />
            Archive validated
          </span>
        </div>
      </div>
    </PreviewFrame>
  );
}

function EvaluationPreview() {
  const scores = [
    { label: 'Requirements met', value: 90 },
    { label: 'Code structure', value: 88 },
    { label: 'Implementation quality', value: 82 },
    { label: 'Documentation', value: 74 },
  ];

  return (
    <PreviewFrame title="Evaluation Report" tag="Reviewer scorecard">
      <div className="grid gap-4 sm:grid-cols-[7.5rem_1fr] sm:items-center">
        <div className="flex flex-col items-center justify-center rounded-2xl bg-gradient-to-br from-brand-600 to-brand-800 px-4 py-5 text-white">
          <p className="font-display text-4xl font-extrabold leading-none">84</p>
          <p className="mt-1.5 text-[10px] font-bold uppercase tracking-wider text-brand-100">
            out of 100
          </p>
          <p className="mt-2 rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-semibold text-white">
            task-tracker.zip
          </p>
        </div>

        <div className="space-y-3">
          {scores.map((score) => (
            <div key={score.label}>
              <div className="flex items-center justify-between gap-3 text-[11px]">
                <span className="font-medium text-brand-900/70">{score.label}</span>
                <span className="font-bold text-brand-900">{score.value}/100</span>
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-brand-100">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-brand-600 to-brand-400"
                  style={{ width: `${score.value}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </PreviewFrame>
  );
}

function OnboardingPreview() {
  const checklist = [
    { label: 'Identity proof', status: 'Verified', complete: true },
    { label: 'Degree certificate', status: 'Verified', complete: true },
    { label: 'Bank account details', status: 'Pending', complete: false },
    { label: 'Policy acknowledgement', status: 'Pending', complete: false },
  ];

  return (
    <PreviewFrame title="Onboarding Workspace" tag="In progress">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-brand-100 bg-white p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-bold text-brand-950">Offer letter</p>
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-700">
              Accepted
            </span>
          </div>
          <p className="mt-3 text-[11px] text-brand-900/55">Frontend Developer</p>
          <p className="mt-0.5 font-display text-lg font-extrabold text-brand-950">
            ₹7,20,000 <span className="text-xs font-semibold text-brand-900/50">/ year</span>
          </p>
          <div className="mt-3 flex items-center justify-between border-t border-brand-100 pt-2.5 text-[11px]">
            <span className="text-brand-900/55">Joining date</span>
            <span className="font-semibold text-brand-900">1 Feb 2027</span>
          </div>
        </div>

        <div className="rounded-xl border border-brand-100 bg-white p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-bold text-brand-950">Verification checklist</p>
            <span className="text-[10px] font-semibold text-brand-600">2 / 4 complete</span>
          </div>
          <ul className="mt-3 space-y-2">
            {checklist.map((item) => (
              <li key={item.label} className="flex items-center justify-between gap-2 text-[11px]">
                <span className="flex items-center gap-1.5 text-brand-900/70">
                  {item.complete ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-brand-600" />
                  ) : (
                    <Circle className="h-3.5 w-3.5 text-brand-300" />
                  )}
                  {item.label}
                </span>
                <span
                  className={
                    item.complete
                      ? 'font-semibold text-emerald-700'
                      : 'font-semibold text-amber-600'
                  }
                >
                  {item.status}
                </span>
              </li>
            ))}
          </ul>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-brand-100">
            <div className="h-full w-1/2 rounded-full bg-gradient-to-r from-brand-600 to-brand-400" />
          </div>
        </div>
      </div>
    </PreviewFrame>
  );
}

export function WorkflowPreview({ stageId }: { stageId: WorkflowStageId }) {
  switch (stageId) {
    case 'application':
      return <ApplicationPreview />;
    case 'shortlisting':
      return <ShortlistingPreview />;
    case 'assessment':
      return <AssessmentPreview />;
    case 'evaluation':
      return <EvaluationPreview />;
    case 'onboarding':
      return <OnboardingPreview />;
  }
}
