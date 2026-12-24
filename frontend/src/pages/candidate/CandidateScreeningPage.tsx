import { Link } from 'react-router-dom';
import { ShieldCheck, CheckCircle2, AlertTriangle, Lightbulb, ArrowRight } from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import { PageHeader } from '../../components/common/PageHeader';
import { StatusBadge } from '../../components/common/StatusBadge';
import { ProgressBar } from '../../components/ui/ProgressBar';
import { EmptyState } from '../../components/common/EmptyState';

export function CandidateScreeningPage() {
  const { applications, jobs, candidateProfile } = useAppData();
  const mine = applications.filter(
    (a) => a.candidateEmail === candidateProfile.email || a.id === 'app-201',
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Resume Screening"
        subtitle="See how your resume matches role criteria, which skills were detected, and tips to strengthen your profile."
      />

      <div className="flex items-start gap-3 rounded-2xl border border-brand-200 bg-brand-50/80 p-4 text-sm text-brand-900/80">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-brand-600" />
        <p>
          <strong>Decision support only:</strong> Automated resume screening scores are mock previews highlighting skill overlap and profile gaps. Human recruiters review every application before making shortlisting decisions.
        </p>
      </div>

      {mine.length === 0 ? (
        <EmptyState
          title="No screening results yet"
          description="Apply to an open position to see your AI resume screening breakdown and suggestions."
          action={<Link to="/candidate/jobs" className="btn">Browse Jobs</Link>}
        />
      ) : (
        <div className="space-y-6">
          {mine.map((app) => {
            const job = jobs.find((j) => j.id === app.jobId);
            return (
              <article key={app.id} className="yg-card space-y-6 p-6 sm:p-8">
                <div className="flex flex-col justify-between gap-4 border-b border-brand-100 pb-5 sm:flex-row sm:items-center">
                  <div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h3 className="font-display text-xl font-extrabold text-brand-900">
                        {job?.title ?? 'Role'}
                      </h3>
                      <StatusBadge status={app.screeningStatus} />
                    </div>
                    <p className="mt-1 text-sm text-brand-900/65">
                      {job?.company} · Screened file: <strong>{app.resumeName}</strong>
                    </p>
                    <p className="mt-2 max-w-2xl text-sm text-brand-900/80">{app.screeningSummary}</p>
                  </div>
                  <div className="shrink-0 rounded-2xl bg-brand-600 px-6 py-3.5 text-center text-white shadow-soft">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-brand-100">
                      Job Match
                    </p>
                    <p className="font-display text-3xl font-extrabold">{app.screeningScore}%</p>
                  </div>
                </div>

                {/* Criteria Breakdown */}
                <div className="grid gap-4 md:grid-cols-3">
                  {app.screeningBreakdown.map((item) => (
                    <div key={item.criterion} className="rounded-xl border border-brand-100 bg-brand-50/40 p-4">
                      <ProgressBar label={item.criterion} value={item.score} showValue />
                      <p className="mt-2 text-xs text-brand-900/65">{item.note}</p>
                    </div>
                  ))}
                </div>

                {/* Matched vs Missing Skills */}
                <div className="grid gap-5 md:grid-cols-2">
                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-5">
                    <h4 className="flex items-center gap-2 text-sm font-bold text-emerald-900">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      Matched skills
                    </h4>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {app.extractedSkills.map((s) => (
                        <span key={s} className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-emerald-800 shadow-sm">
                          {s}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-amber-200 bg-amber-50/40 p-5">
                    <h4 className="flex items-center gap-2 text-sm font-bold text-amber-900">
                      <AlertTriangle className="h-4 w-4 text-amber-600" />
                      Missing or unlisted skills
                    </h4>
                    {app.missingSkills.length === 0 ? (
                      <p className="mt-3 text-xs text-emerald-800">All key listed skills were detected.</p>
                    ) : (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {app.missingSkills.map((s) => (
                          <span key={s} className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-amber-800 shadow-sm">
                            {s}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Improvement Suggestions */}
                <div className="rounded-2xl border border-brand-100 bg-surface-subtle p-5">
                  <h4 className="flex items-center gap-2 text-sm font-bold text-brand-900">
                    <Lightbulb className="h-4 w-4 text-brand-600" />
                    Resume feedback &amp; improvement suggestions
                  </h4>
                  <ul className="mt-3 space-y-1.5 text-sm text-brand-900/75">
                    {app.gaps.map((g) => (
                      <li key={g}>• Consider addressing: {g}</li>
                    ))}
                    <li>• Quantify project outcomes (performance gains, user counts, or test coverage) where possible.</li>
                  </ul>
                  <div className="mt-4 flex flex-wrap gap-3">
                    <Link to="/candidate/profile" className="btn-secondary px-4 py-2 text-xs">
                      Update Resume
                    </Link>
                    <Link to={`/candidate/applications/${app.id}`} className="link inline-flex items-center gap-1 self-center text-xs">
                      Track application
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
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
