import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Briefcase,
  FileText,
  ScanSearch,
  ClipboardList,
  Code2,
  Mic,
  CheckSquare,
  Gift,
  UserCheck,
  ArrowRight,
} from 'lucide-react';
import { cn } from '../../../utils/cn';

const LIFECYCLE_STEPS = [
  { id: 'create', label: 'Job Creation', icon: Briefcase, title: 'Publish structured job roles', desc: 'Define required skills, experience, location, and application deadlines in minutes.' },
  { id: 'apply', label: 'Application', icon: FileText, title: 'Guided candidate applications', desc: 'Candidates browse openings, upload resumes, and submit verified details seamlessly.' },
  { id: 'screen', label: 'Resume Screening', icon: ScanSearch, title: 'AI-assisted screening insights', desc: 'Highlight matched skills, potential gaps, and requirement alignment for recruiter review.' },
  { id: 'assess', label: 'Assessment', icon: ClipboardList, title: 'Role-specific practical tasks', desc: 'Assign real-world challenges with clear requirements, deliverables, and deadlines.' },
  { id: 'evaluate', label: 'Project Evaluation', icon: Code2, title: 'Structured submission reports', desc: 'Review uploaded ZIP archives alongside criterion-wise scores and actionable feedback.' },
  { id: 'interview', label: 'Interview', icon: Mic, title: 'AI-led interview workflows', desc: 'Configure interview focus areas and inspect response insights consistently.' },
  { id: 'select', label: 'Selection', icon: CheckSquare, title: 'Informed hiring decisions', desc: 'Shortlist, hold, select, or decline candidates with documented recruiter reasoning.' },
  { id: 'offer', label: 'Offer', icon: Gift, title: 'Clear offer management', desc: 'Create offers, share compensation terms, and track candidate responses transparently.' },
  { id: 'onboard', label: 'Onboarding', icon: UserCheck, title: 'Checklist-driven Day 1', desc: 'Collect onboarding documents, verify submissions, and track readiness until start date.' },
];

export function RecruitmentLifecycleSection() {
  const [activeId, setActiveId] = useState(LIFECYCLE_STEPS[0].id);
  const activeIdx = LIFECYCLE_STEPS.findIndex((s) => s.id === activeId);
  const active = LIFECYCLE_STEPS[activeIdx] ?? LIFECYCLE_STEPS[0];
  const ActiveIcon = active.icon;

  return (
    <section id="lifecycle" className="bg-surface-subtle py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-3xl text-center">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-600">
            End-to-End Hiring Journey
          </p>
          <h2 className="mt-3 font-display text-3xl font-extrabold tracking-tight text-brand-900 sm:text-4xl lg:text-[48px] lg:leading-[1.1]">
            One complete recruitment lifecycle
          </h2>
          <p className="mt-4 text-base text-brand-900/70 sm:text-lg">
            Move smoothly from publishing an open role to welcoming your new hire on day one without scattered spreadsheets or email threads.
          </p>
        </div>

        {/* Horizontal Interactive Timeline Stepper */}
        <div className="yg-scroll-thin mt-12 overflow-x-auto pb-3">
          <div className="mx-auto flex min-w-max items-center justify-center gap-2 border-b border-brand-200/80 px-2">
            {LIFECYCLE_STEPS.map((step, index) => {
              const Icon = step.icon;
              const isActive = step.id === active.id;
              return (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => setActiveId(step.id)}
                  className={cn(
                    'flex items-center gap-2 border-b-[3px] px-3.5 py-3.5 text-sm font-semibold transition-all',
                    isActive
                      ? 'border-brand-600 text-brand-700'
                      : 'border-transparent text-brand-900/55 hover:text-brand-900',
                  )}
                >
                  <span
                    className={cn(
                      'grid h-6 w-6 place-items-center rounded-full text-[11px] font-bold',
                      isActive ? 'bg-brand-600 text-white' : 'bg-brand-100 text-brand-700',
                    )}
                  >
                    {index + 1}
                  </span>
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="whitespace-nowrap">{step.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Active Stage Panel — Wrike split showcase */}
        <div className="mt-10 grid items-center gap-8 rounded-3xl border border-brand-100 bg-white p-6 shadow-soft sm:p-10 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <span className="inline-flex items-center gap-2 rounded-full bg-brand-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-brand-700">
              Stage {activeIdx + 1} of {LIFECYCLE_STEPS.length}
            </span>
            <h3 className="mt-4 font-display text-2xl font-extrabold text-brand-900 sm:text-3xl">
              {active.title}
            </h3>
            <p className="mt-3 text-base leading-relaxed text-brand-900/70">{active.desc}</p>

            <div className="mt-7 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => {
                  const next = LIFECYCLE_STEPS[(activeIdx + 1) % LIFECYCLE_STEPS.length];
                  setActiveId(next.id);
                }}
                className="btn-secondary"
              >
                Next stage
                <ArrowRight className="h-4 w-4" />
              </button>
              <Link to="/register/candidate" className="btn">
                Try the workflow
              </Link>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="rounded-2xl border border-brand-100 bg-gradient-to-br from-brand-50 via-white to-sky-50/60 p-6">
              <div className="flex items-center gap-3">
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-600 text-white shadow-md shadow-brand-600/20">
                  <ActiveIcon className="h-6 w-6" />
                </span>
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-brand-600">
                    Active Stage
                  </p>
                  <p className="font-display text-lg font-bold text-brand-900">{active.label}</p>
                </div>
              </div>

              <div className="mt-6 grid gap-2.5 sm:grid-cols-3">
                {LIFECYCLE_STEPS.map((s, i) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setActiveId(s.id)}
                    className={cn(
                      'rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition-all',
                      i < activeIdx
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                        : i === activeIdx
                          ? 'border-brand-600 bg-brand-600 text-white shadow-sm'
                          : 'border-brand-100 bg-white text-brand-900/65 hover:border-brand-300',
                    )}
                  >
                    <span className="block opacity-70">Step {i + 1}</span>
                    <span className="mt-0.5 block truncate">{s.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
