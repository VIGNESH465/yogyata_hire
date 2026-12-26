import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Lightbulb,
  ArrowRight,
  Clock,
  Circle,
  Sparkles,
  FileText,
} from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import { PageHeader } from '../../components/common/PageHeader';
import { StatusBadge } from '../../components/common/StatusBadge';
import { EmptyState } from '../../components/common/EmptyState';
import { compareSkills } from '../../utils/screening';
import {
  getCandidateApplications,
  getScreeningProgress,
  ScreeningProgressStep,
} from '../../utils/candidate';

function StepIcon({ state }: { state: ScreeningProgressStep['state'] }) {
  if (state === 'complete') return <CheckCircle2 className="h-4 w-4 text-emerald-600" />;
  if (state === 'current') return <Clock className="h-4 w-4 text-brand-600" />;
  return <Circle className="h-4 w-4 text-brand-300" />;
}

export function CandidateScreeningPage() {
  const { applications, jobs, candidateProfile } = useAppData();
  const mine = getCandidateApplications(applications, candidateProfile);

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Resume Screening"
        subtitle="Track your screening progress, see which required skills were detected, and review tips to strengthen your profile."
      />

      <div className="flex items-start gap-3 rounded-2xl border border-brand-200 bg-brand-50/80 p-4 text-sm text-brand-900/80">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-brand-600" />
        <p>
          <strong>Feedback, not a ranking:</strong> Screening compares your resume with the role&apos;s listed
          requirements and gives you practical suggestions. Numeric match scores and other candidates&apos;
          information are never shown here. Human recruiters review every application before making decisions.
        </p>
      </div>

      {mine.length === 0 ? (
        <EmptyState
          title="No screening progress yet"
          description="Apply to an open position to track your resume screening progress and feedback."
          action={<Link to="/candidate/jobs" className="btn">Browse Jobs</Link>}
        />
      ) : (
        <div className="space-y-6">
          {mine.map((app) => {
            const job = jobs.find((j) => j.id === app.jobId);
            const steps = getScreeningProgress(app);
            const completedSteps = steps.filter((s) => s.state === 'complete').length;
            const requiredSkills = job?.skills ?? [];
            const candidateSkills = Array.from(
              new Set([...(app.extractedSkills ?? []), ...(candidateProfile.skills ?? [])]),
            );
            const comparison = requiredSkills.length
              ? compareSkills(requiredSkills, candidateSkills)
              : {
                  matched: app.extractedSkills ?? [],
                  missing: app.missingSkills ?? [],
                };
            const currentStep = steps.find((s) => s.state === 'current') ?? steps[steps.length - 1];

            return (
              <article key={app.id} className="yg-card space-y-6 p-6 sm:p-8">
                <div className="flex flex-col justify-between gap-4 border-b border-brand-100 pb-5 sm:flex-row sm:items-start">
                  <div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h3 className="font-display text-xl font-extrabold text-brand-900">
                        {job?.title ?? 'Role'}
                      </h3>
                      <StatusBadge status={app.screeningStatus} />
                    </div>
                    <p className="mt-1 text-sm text-brand-900/65">
                      {job?.company ?? 'Hiring Team'} · Resume:{' '}
                      <strong className="text-brand-900/80">{app.resumeName}</strong>
                    </p>
                    <p className="mt-2 max-w-2xl text-sm text-brand-900/75">{app.screeningSummary}</p>
                  </div>
                  <div className="shrink-0 rounded-2xl border border-brand-100 bg-brand-50/60 px-5 py-3.5">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-brand-600">
                      Screening progress
                    </p>
                    <p className="mt-0.5 font-display text-lg font-extrabold text-brand-900">
                      {completedSteps} of {steps.length} stages complete
                    </p>
                    <p className="mt-0.5 text-xs text-brand-900/60">
                      {currentStep.state === 'current'
                        ? `Now: ${currentStep.label}`
                        : `Latest: ${currentStep.label}`}
                    </p>
                  </div>
                </div>

                {/* Screening Progress Stepper */}
                <section>
                  <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-brand-900/55">
                    Screening progress
                  </h4>
                  <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    {steps.map((step, index) => (
                      <li
                        key={step.id}
                        className={`rounded-xl border p-4 ${
                          step.state === 'current'
                            ? 'border-brand-300 bg-brand-50/70'
                            : step.state === 'complete'
                              ? 'border-emerald-200 bg-emerald-50/40'
                              : 'border-brand-100 bg-white'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className={`grid h-7 w-7 shrink-0 place-items-center rounded-full ${
                              step.state === 'complete'
                                ? 'bg-emerald-100'
                                : step.state === 'current'
                                  ? 'bg-brand-100'
                                  : 'bg-brand-50'
                            }`}
                          >
                            <StepIcon state={step.state} />
                          </span>
                          <div className="min-w-0">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-brand-900/45">
                              Step {index + 1}
                            </p>
                            <p
                              className={`truncate text-sm font-bold ${
                                step.state === 'upcoming' ? 'text-brand-900/50' : 'text-brand-900'
                              }`}
                            >
                              {step.label}
                            </p>
                          </div>
                        </div>
                        <p className="mt-2 text-xs text-brand-900/65">{step.description}</p>
                        <p
                          className={`mt-2 text-[10px] font-bold uppercase tracking-wide ${
                            step.state === 'complete'
                              ? 'text-emerald-700'
                              : step.state === 'current'
                                ? 'text-brand-700'
                                : 'text-brand-900/35'
                          }`}
                        >
                          {step.state === 'complete'
                            ? 'Completed'
                            : step.state === 'current'
                              ? 'In progress'
                              : 'Up next'}
                        </p>
                      </li>
                    ))}
                  </ol>
                </section>

                {/* Matched vs Missing Skills */}
                <div className="grid gap-5 md:grid-cols-2">
                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-5">
                    <h4 className="flex items-center gap-2 text-sm font-bold text-emerald-900">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      Matched skills
                    </h4>
                    <p className="mt-1 text-xs text-emerald-900/70">
                      {comparison.matched.length} of {requiredSkills.length || comparison.matched.length}{' '}
                      required skills were found on your resume or profile.
                    </p>
                    {comparison.matched.length === 0 ? (
                      <p className="mt-3 text-xs text-brand-900/55">
                        No required skills matched yet. Add your relevant skills to your profile.
                      </p>
                    ) : (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {comparison.matched.map((s) => (
                          <span
                            key={s}
                            className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-emerald-800 shadow-sm"
                          >
                            {s}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="rounded-2xl border border-amber-200 bg-amber-50/40 p-5">
                    <h4 className="flex items-center gap-2 text-sm font-bold text-amber-900">
                      <AlertTriangle className="h-4 w-4 text-amber-600" />
                      Skills to add or highlight
                    </h4>
                    <p className="mt-1 text-xs text-amber-900/70">
                      Adding these to your resume or profile can improve future screening feedback.
                    </p>
                    {comparison.missing.length === 0 ? (
                      <p className="mt-3 text-xs font-medium text-emerald-800">
                        All listed job skills were detected. Keep your resume up to date.
                      </p>
                    ) : (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {comparison.missing.map((s) => (
                          <span
                            key={s}
                            className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-amber-800 shadow-sm"
                          >
                            {s}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Useful Feedback */}
                <div className="grid gap-5 md:grid-cols-2">
                  {app.strengths.length > 0 && (
                    <div className="rounded-2xl border border-brand-100 bg-brand-50/40 p-5">
                      <h4 className="flex items-center gap-2 text-sm font-bold text-brand-900">
                        <Sparkles className="h-4 w-4 text-brand-600" />
                        What looks strong
                      </h4>
                      <ul className="mt-3 space-y-1.5 text-sm text-brand-900/75">
                        {app.strengths.map((strength) => (
                          <li key={strength}>• {strength}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="rounded-2xl border border-brand-100 bg-surface-subtle p-5">
                    <h4 className="flex items-center gap-2 text-sm font-bold text-brand-900">
                      <Lightbulb className="h-4 w-4 text-brand-600" />
                      Resume feedback &amp; improvement suggestions
                    </h4>
                    <ul className="mt-3 space-y-1.5 text-sm text-brand-900/75">
                      {app.gaps.map((gap) => (
                        <li key={gap}>• {gap}</li>
                      ))}
                      {comparison.missing.length > 0 && (
                        <li>
                          • Add examples or projects that show your experience with{' '}
                          {comparison.missing.join(', ')}.
                        </li>
                      )}
                      <li>
                        • Quantify project outcomes (performance gains, user counts, or test coverage)
                        where possible.
                      </li>
                      <li>
                        • Keep your resume file current and attach the latest version when applying.
                      </li>
                    </ul>
                    <div className="mt-4 flex flex-wrap gap-3">
                      <Link to="/candidate/profile" className="btn-secondary px-4 py-2 text-xs">
                        <FileText className="h-3.5 w-3.5" />
                        Update Resume
                      </Link>
                      <Link
                        to={`/candidate/applications/${app.id}`}
                        className="link inline-flex items-center gap-1 self-center text-xs"
                      >
                        Track application
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
