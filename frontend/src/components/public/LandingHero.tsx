import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Code2,
  FileText,
  ScanSearch,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react';

const HERO_POINTS = [
  'Role-based access',
  'Practical .zip assessments',
  'Structured onboarding',
];

const PIPELINE_STEPS = [
  {
    icon: FileText,
    title: 'Application & resume submitted',
    detail: 'Frontend Developer · Resume submitted',
    active: false,
  },
  {
    icon: ScanSearch,
    title: 'AI resume shortlisting',
    detail: '89% alignment with role criteria',
    active: false,
  },
  {
    icon: Code2,
    title: 'Practical assessment submitted',
    detail: 'task-tracker-app.zip · Archive validated',
    active: false,
  },
  {
    icon: ShieldCheck,
    title: 'Automated project evaluation',
    detail: 'Structured scorecard · 84 / 100',
    active: false,
  },
  {
    icon: UserCheck,
    title: 'Structured onboarding in progress',
    detail: 'Offer accepted · 4 of 6 checks complete',
    active: true,
  },
];

export function LandingHero() {
  return (
    <section
      aria-labelledby="hero-heading"
      className="relative overflow-hidden border-b border-brand-100/70 bg-gradient-to-b from-brand-50/80 via-white to-white"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-24 top-10 h-72 w-72 rounded-full bg-brand-200/40 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 bottom-0 h-96 w-96 rounded-full bg-sky-200/40 blur-3xl"
      />

      <div className="relative mx-auto grid max-w-7xl items-center gap-14 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-12 lg:gap-10 lg:px-8 lg:py-24">
        <div className="lg:col-span-6">
          <span className="inline-flex items-center gap-2 rounded-full border border-brand-200 bg-white/80 px-3.5 py-1.5 text-xs font-semibold text-brand-700 shadow-sm">
            <Sparkles className="h-3.5 w-3.5 text-brand-600" />
            AI-powered recruitment &amp; onboarding
          </span>

          <h1
            id="hero-heading"
            className="mt-6 font-display text-4xl font-extrabold leading-[1.08] tracking-tight text-brand-950 sm:text-5xl lg:text-[56px]"
          >
            Hire for real engineering capability,{' '}
            <span className="text-brand-600">not just resumes.</span>
          </h1>

          <p className="mt-5 max-w-xl text-base leading-relaxed text-brand-900/70 sm:text-lg">
            Yogyata brings resume screening, practical .zip project assessments, and
            structured onboarding into one transparent, merit-based workflow.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            <Link
              to="/register/candidate"
              className="btn px-6 py-3 text-base"
            >
              Get started
              <ArrowRight className="h-4 w-4" />
            </Link>
            <a href="#platform" className="btn-secondary px-6 py-3 text-base">
              Explore the platform
            </a>
          </div>

          <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2.5 text-sm text-brand-900/65">
            {HERO_POINTS.map((point) => (
              <li key={point} className="inline-flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-brand-600" />
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="relative lg:col-span-6">
          <div
            aria-hidden="true"
            className="absolute -inset-6 rounded-[2rem] bg-gradient-to-br from-brand-200/50 via-white/40 to-sky-200/50 blur-2xl"
          />

          <div className="relative rounded-3xl border border-brand-100 bg-white p-5 shadow-card sm:p-6">
            <div className="flex items-center justify-between gap-3 border-b border-brand-100 pb-4">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex shrink-0 gap-1" aria-hidden="true">
                  <span className="h-2 w-2 rounded-full bg-brand-200" />
                  <span className="h-2 w-2 rounded-full bg-brand-300" />
                  <span className="h-2 w-2 rounded-full bg-brand-500" />
                </span>
                <span className="truncate text-xs font-bold text-brand-950 sm:text-sm">
                  Frontend Developer · Hiring pipeline
                </span>
              </div>
              <span className="shrink-0 rounded-full bg-brand-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-brand-700">
                Sample view
              </span>
            </div>

            <div className="mt-4 flex items-center justify-between gap-3 text-xs">
              <span className="font-semibold text-brand-900/65">Stage 5 of 5 · Onboarding</span>
              <span className="font-bold text-brand-700">86% complete</span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-brand-100">
              <div className="h-full w-[86%] rounded-full bg-gradient-to-r from-brand-600 to-brand-400" />
            </div>

            <ol className="mt-4 space-y-1.5">
              {PIPELINE_STEPS.map((step) => {
                const Icon = step.icon;
                return (
                  <li
                    key={step.title}
                    className={
                      step.active
                        ? 'flex items-center gap-3 rounded-2xl border border-brand-200 bg-brand-50/70 px-3 py-3'
                        : 'flex items-center gap-3 rounded-2xl px-3 py-2.5'
                    }
                  >
                    <span
                      className={
                        step.active
                          ? 'grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-600 text-white shadow-sm shadow-brand-600/25'
                          : 'grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600'
                      }
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[13px] font-bold leading-snug text-brand-950">
                        {step.title}
                      </span>
                      <span className="mt-0.5 block text-[11px] leading-snug text-brand-900/55">
                        {step.detail}
                      </span>
                    </span>
                    {step.active ? (
                      <span className="shrink-0 rounded-full bg-brand-600 px-2 py-0.5 text-[10px] font-semibold text-white">
                        Active
                      </span>
                    ) : (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-brand-500" />
                    )}
                  </li>
                );
              })}
            </ol>

            <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-brand-100 bg-brand-50/60 px-4 py-3 text-xs leading-relaxed text-brand-900/65">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
              <p>
                <span className="font-semibold text-brand-900">Decision support:</span> AI
                assists screening and evaluation. The hiring team makes the final call.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
