import { Link } from 'react-router-dom';
import { FolderArchive, CheckCircle2, ArrowRight } from 'lucide-react';

export function PracticalAssessmentBanner() {
  return (
    <section id="how-it-works" className="bg-white py-10 sm:py-14">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Wrike collaborate-2026-promotion style rounded banner card */}
        <div className="relative overflow-hidden rounded-[24px] bg-surface-muted p-8 sm:p-12 lg:p-16">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div className="relative z-10 lg:col-span-7">
              <span className="inline-flex items-center gap-2 rounded-full bg-brand-100 px-3 py-1 text-xs font-bold uppercase tracking-wider text-brand-700">
                Practical Assessment Focus
              </span>
              <h2 className="mt-4 font-display text-2xl font-extrabold leading-tight text-brand-900 sm:text-3xl lg:text-4xl">
                Assess real capabilities through practical project assignments
              </h2>
              <p className="mt-4 max-w-2xl text-base leading-relaxed text-brand-900/75 sm:text-lg">
                Resumes only tell part of the story. With Yogyata, recruiters issue concise project tasks, candidates upload clean ZIP submissions, and structured evaluation scorecards highlight real strengths and growth areas.
              </p>
              <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm font-medium text-brand-900/80">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-brand-600" />
                  ZIP upload &amp; history
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-brand-600" />
                  Skill-wise score breakdown
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-brand-600" />
                  Recruiter feedback notes
                </span>
              </div>
              <Link
                to="/login"
                className="mt-8 inline-flex min-h-[54px] items-center gap-2 rounded-xl bg-brand-900 px-7 py-3 text-base font-semibold text-white transition-all hover:bg-brand-600"
              >
                Explore Assessment Flow
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="lg:col-span-5">
              <div className="rounded-2xl border border-brand-200/80 bg-white p-5 shadow-card">
                <div className="flex items-center gap-3 border-b border-brand-100 pb-4">
                  <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand-50 text-brand-600">
                    <FolderArchive className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-brand-900">task-tracker-submission.zip</p>
                    <p className="text-xs text-brand-900/55">1.4 MB · Sample Practical Submission</p>
                  </div>
                </div>
                <div className="mt-4 space-y-2.5 text-xs">
                  {[
                    ['Requirements met', '90 / 100', '90%'],
                    ['Code quality', '82 / 100', '82%'],
                    ['Project structure', '88 / 100', '88%'],
                    ['Documentation', '74 / 100', '74%'],
                  ].map(([lbl, score, w]) => (
                    <div key={lbl}>
                      <div className="mb-1 flex justify-between font-semibold text-brand-900/80">
                        <span>{lbl}</span>
                        <span>{score}</span>
                      </div>
                      <div className="h-2 rounded-full bg-brand-100">
                        <div className="h-full rounded-full bg-gradient-to-r from-brand-600 to-brand-400" style={{ width: w }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
