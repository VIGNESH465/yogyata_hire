import { Link } from 'react-router-dom';
import { ArrowRight, FileSearch, Code2, Mic, CheckCircle2, ShieldAlert } from 'lucide-react';

export function AICapabilitiesSection() {
  return (
    <section id="features" className="bg-white pb-24 pt-6 sm:pb-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto mb-12 max-w-3xl text-center">
          <h2 className="font-display text-3xl font-extrabold tracking-tight text-brand-900 sm:text-4xl lg:text-[48px] lg:leading-[1.1]">
            AI capabilities built for real hiring decisions
          </h2>
          <p className="mt-4 text-base leading-relaxed text-brand-900/70 sm:text-lg">
            Speed up repetitive review steps while keeping recruiters firmly in charge of every shortlist, feedback note, and final hiring decision.
          </p>
        </div>

        {/* Wrike-inspired bento grid: 2 wide top cards + 1 featured bottom row */}
        <div className="grid gap-4 lg:grid-cols-2">
          {/* Card 1: AI Resume Screening */}
          <article className="group flex flex-col justify-between overflow-hidden rounded-[20px] border-2 border-surface-muted bg-surface-muted transition-all duration-200 hover:border-brand-400 hover:shadow-card sm:flex-row">
            <div className="flex flex-1 flex-col justify-between p-7 sm:p-8">
              <div>
                <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-white text-brand-600 shadow-sm">
                  <FileSearch className="h-5 w-5" />
                </div>
                <h3 className="mt-5 font-display text-2xl font-bold text-brand-900">
                  AI Resume Screening
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-brand-900/70">
                  Automatically organize applicant resumes against job criteria so hiring teams review structured skill signals faster.
                </p>
                <ul className="mt-4 space-y-2 text-sm text-brand-900/80">
                  {['Resume analysis', 'Skill extraction', 'Job requirement matching', 'Candidate screening insights'].map((pt) => (
                    <li key={pt} className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-brand-600" />
                      {pt}
                    </li>
                  ))}
                </ul>
              </div>
              <Link
                to="/login"
                className="mt-6 inline-flex items-center gap-2 text-base font-semibold text-brand-700 group-hover:text-brand-900"
              >
                Explore screening
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </Link>
            </div>

            <div className="flex items-center justify-center border-t border-brand-100 bg-white/70 p-6 sm:w-[44%] sm:border-l sm:border-t-0">
              <div className="w-full space-y-3 rounded-2xl border border-brand-100 bg-white p-4 shadow-soft">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-brand-900">Skill Match Summary</span>
                  <span className="rounded-full bg-brand-100 px-2 py-0.5 text-brand-700">89%</span>
                </div>
                {[
                  ['Core skills', 92],
                  ['Experience', 85],
                  ['Project depth', 89],
                ].map(([label, val]) => (
                  <div key={String(label)}>
                    <div className="mb-1 flex justify-between text-[11px] font-medium text-brand-900/70">
                      <span>{label}</span>
                      <span>{val}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-brand-100">
                      <div
                        className="h-full rounded-full bg-brand-600"
                        style={{ width: `${val}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </article>

          {/* Card 2: AI Project Evaluation */}
          <article className="group flex flex-col justify-between overflow-hidden rounded-[20px] border-2 border-surface-muted bg-surface-muted transition-all duration-200 hover:border-brand-400 hover:shadow-card sm:flex-row">
            <div className="flex flex-1 flex-col justify-between p-7 sm:p-8">
              <div>
                <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-white text-sky-600 shadow-sm">
                  <Code2 className="h-5 w-5" />
                </div>
                <h3 className="mt-5 font-display text-2xl font-bold text-brand-900">
                  AI Project Evaluation
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-brand-900/70">
                  Go beyond keyword matching by evaluating real assignment ZIP submissions with transparent scorecards.
                </p>
                <ul className="mt-4 space-y-2 text-sm text-brand-900/80">
                  {['Practical assignment assessment', 'Submission analysis', 'Evaluation reports', 'Feedback generation'].map((pt) => (
                    <li key={pt} className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-sky-600" />
                      {pt}
                    </li>
                  ))}
                </ul>
              </div>
              <Link
                to="/login"
                className="mt-6 inline-flex items-center gap-2 text-base font-semibold text-brand-700 group-hover:text-brand-900"
              >
                Explore evaluations
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </Link>
            </div>

            <div className="flex items-center justify-center border-t border-brand-100 bg-white/70 p-6 sm:w-[44%] sm:border-l sm:border-t-0">
              <div className="w-full space-y-2.5 rounded-2xl border border-brand-100 bg-white p-4 shadow-soft">
                <p className="text-xs font-bold text-brand-900">Project Rubric Report</p>
                <div className="rounded-xl bg-brand-50 px-3 py-2 text-[11px] text-brand-900/80">
                  <span className="font-bold text-brand-700">Strength:</span> Clean folder structure &amp; responsive layouts.
                </div>
                <div className="rounded-xl bg-amber-50 px-3 py-2 text-[11px] text-amber-900/85">
                  <span className="font-bold">Improve:</span> Add unit tests for edge-case filters.
                </div>
              </div>
            </div>
          </article>
        </div>

        {/* Bottom Row: AI Interview + Decision Support Banner */}
        <div className="mt-4 grid gap-4 lg:grid-cols-3">
          <article className="group flex flex-col justify-between rounded-[20px] border-2 border-surface-muted bg-surface-muted p-7 transition-all duration-200 hover:border-brand-400 hover:shadow-card lg:col-span-2 lg:flex-row lg:items-center lg:gap-8">
            <div className="flex-1">
              <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-white text-brand-600 shadow-sm">
                <Mic className="h-5 w-5" />
              </div>
              <h3 className="mt-5 font-display text-2xl font-bold text-brand-900">
                AI Interview
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-brand-900/70">
                Configure role-specific interview topics and review structured candidate response summaries in one consistent format.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                {['AI-led interview experience', 'Question-based assessment', 'Interview response analysis'].map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full border border-brand-200 bg-white px-3 py-1 text-xs font-semibold text-brand-800"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>

            <div className="mt-6 w-full shrink-0 rounded-2xl border border-brand-100 bg-white p-4 shadow-soft lg:mt-0 lg:w-72">
              <p className="text-[11px] font-bold uppercase tracking-wider text-brand-600">
                Sample Question Insight
              </p>
              <p className="mt-2 text-xs font-semibold text-brand-900">
                “How do you structure state and error handling in async React forms?”
              </p>
              <p className="mt-2 text-[11px] text-brand-900/65">
                Clear explanation of validation schemas, loading guards, and recoverable error states.
              </p>
            </div>
          </article>

          <article className="flex flex-col justify-between rounded-[20px] bg-gradient-to-br from-brand-900 to-brand-700 p-7 text-white shadow-soft">
            <div>
              <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-white/15">
                <ShieldAlert className="h-5 w-5 text-brand-100" />
              </div>
              <h3 className="mt-5 font-display text-xl font-bold">
                Human-first decision support
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-brand-100/85">
                Every AI score, insight, and report acts purely as structured decision support. Recruiters retain full accountability for shortlisting and final selection.
              </p>
            </div>
            <a
              href="#trust"
              className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-brand-100 hover:text-white"
            >
              Read platform principles
              <ArrowRight className="h-4 w-4" />
            </a>
          </article>
        </div>
      </div>
    </section>
  );
}
