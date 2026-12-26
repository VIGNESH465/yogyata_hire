import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, CheckCircle2, AlertTriangle, Calculator } from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import { useToast } from '../../context/ToastContext';
import { PageHeader } from '../../components/common/PageHeader';
import { StatusBadge } from '../../components/common/StatusBadge';
import { FilterSelect } from '../../components/common/FilterSelect';
import { ProgressBar } from '../../components/ui/ProgressBar';
import { compareSkills, getScreeningExplanation, normalizeSkill } from '../../utils/screening';

export function AIResumeScreeningPage() {
  const { applications, jobs, updateScreeningStatus } = useAppData();
  const { showToast } = useToast();
  const [statusFilter, setStatusFilter] = useState('');
  const [sortBy, setSortBy] = useState<'high' | 'low'>('high');

  const handleStatus = (appId: string, name: string, status: 'Reviewed' | 'Flagged') => {
    updateScreeningStatus(appId, status);
    showToast(`Screening marked ${status.toLowerCase()}`, 'success', `Updated screening status for ${name}.`);
  };

  const shown = applications
    .filter((a) => !statusFilter || a.screeningStatus === statusFilter)
    .sort((a, b) => (sortBy === 'high' ? b.screeningScore - a.screeningScore : a.screeningScore - b.screeningScore));

  return (
    <div>
      <PageHeader
        title="AI Resume Screening"
        subtitle="Filter, sort, and inspect extracted skills, requirement alignment, and screening notes."
      />

      <div className="yg-card mb-5 flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
        <FilterSelect
          label="All screening statuses"
          value={statusFilter}
          onChange={setStatusFilter}
          options={['Pending', 'Reviewed', 'Flagged']}
        />
        <select
          aria-label="Sort candidates"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as 'high' | 'low')}
          className="input sm:w-56"
        >
          <option value="high">Match score: High to Low</option>
          <option value="low">Match score: Low to High</option>
        </select>
      </div>

      <div className="mb-6 flex items-start gap-3 rounded-2xl border border-brand-200 bg-brand-50/80 p-4 text-sm text-brand-900/80">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-brand-600" />
        <p>
          <strong>Decision-support feature:</strong> AI resume screening highlights relevant skills and potential gaps to speed up review. Recruiter judgment always comes first. Scores on this page are a transparent <strong>demo heuristic</strong> based on the job&apos;s listed skills and weighted criteria, not a live AI model.
        </p>
      </div>

      <div className="space-y-5">
        {shown.map((app) => {
          const job = jobs.find((j) => j.id === app.jobId);
          const requiredSkills = job?.skills ?? [];
          const { matched, missing } = compareSkills(requiredSkills, app.skills);
          const requiredKeys = new Set(requiredSkills.map(normalizeSkill));
          const additionalSkills = app.skills.filter((skill) => !requiredKeys.has(normalizeSkill(skill)));
          const explanation = getScreeningExplanation(app.screeningBreakdown);
          const displayedScore = explanation.items.length ? explanation.total : app.screeningScore;

          return (
            <article key={app.id} className="yg-card space-y-5 p-6">
              <div className="flex flex-col justify-between gap-4 border-b border-brand-100 pb-4 sm:flex-row sm:items-start">
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h3 className="font-display text-lg font-extrabold text-brand-900">
                      {app.candidateName}
                    </h3>
                    <StatusBadge status={app.screeningStatus} />
                  </div>
                  <p className="mt-1 text-sm text-brand-900/65">
                    {job?.title ?? 'Role'} · Resume: {app.resumeName}
                  </p>
                  <p className="mt-2 max-w-2xl text-sm text-brand-900/80">{app.screeningSummary}</p>
                </div>

                <div className="shrink-0 rounded-2xl bg-brand-50 px-5 py-3 text-center">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-brand-600">
                    Match Score
                  </p>
                  <p className="font-display text-3xl font-extrabold text-brand-900">
                    {displayedScore}%
                  </p>
                  {explanation.items.length > 0 && (
                    <p className="mt-0.5 text-[11px] font-medium text-brand-900/55">
                      {explanation.items.reduce((sum, item) => sum + item.points, 0)} weighted pts
                    </p>
                  )}
                </div>
              </div>

              {/* Score explanation */}
              <div>
                <p className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-brand-900/65">
                  <Calculator className="h-3.5 w-3.5 text-brand-600" />
                  Why this score
                </p>
                {explanation.items.length === 0 ? (
                  <p className="text-sm text-brand-900/60">No criterion breakdown was recorded for this application.</p>
                ) : (
                  <>
                    <div className="grid gap-4 md:grid-cols-3">
                      {explanation.items.map((item) => (
                        <div key={item.criterion} className="rounded-xl border border-brand-100 bg-brand-50/30 p-4">
                          <ProgressBar label={item.criterion} value={item.score} showValue />
                          <p className="mt-2 text-xs text-brand-900/65">{item.note}</p>
                          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-brand-100 pt-2 text-[11px] font-semibold">
                            <span className="rounded-full bg-white px-2 py-0.5 text-brand-700 ring-1 ring-brand-100">
                              Weight {item.weight}%
                            </span>
                            <span className="text-brand-900/70">
                              {item.score} × {item.weight}% = <strong className="text-brand-900">{item.points} pts</strong>
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                    <p className="mt-3 rounded-lg bg-brand-50/60 px-3 py-2 text-xs text-brand-900/70">
                      <strong>{explanation.items.map((item) => item.points).join(' + ')} = {explanation.total} points</strong>
                      {' '}weighted score, rounded from each criterion&apos;s score × weight.
                    </p>
                  </>
                )}
              </div>

              {/* Matched & missing skills */}
              <div className="grid gap-4 md:grid-cols-3">
                <div>
                  <p className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Matched Skills ({matched.length})
                  </p>
                  {matched.length === 0 ? (
                    <span className="text-xs text-amber-700">None of the role&apos;s required skills were found on this profile.</span>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {matched.map((s) => (
                        <span key={s} className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800">
                          {s}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <div>
                  <p className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-700">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Missing / Unlisted Skills ({missing.length})
                  </p>
                  {missing.length === 0 ? (
                    <span className="text-xs text-emerald-700">
                      {requiredSkills.length
                        ? 'All required skills are listed on this profile.'
                        : 'This role has no listed skill requirements.'}
                    </span>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {missing.map((s) => (
                        <span key={s} className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800">
                          {s}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <div>
                  <p className="mb-2 text-xs font-bold uppercase tracking-wider text-brand-900/55">
                    Additional Skills
                  </p>
                  {additionalSkills.length === 0 ? (
                    <span className="text-xs text-brand-900/55">No extra skills beyond the role list.</span>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {additionalSkills.map((s) => (
                        <span key={s} className="rounded-full bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand-700">
                          {s}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {requiredSkills.length > 0 && (
                <p className="text-[11px] text-brand-900/50">
                  Role requirements compared: {requiredSkills.join(', ')}.
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-brand-100 pt-4">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleStatus(app.id, app.candidateName, 'Reviewed')}
                    className="btn px-4 py-2 text-xs"
                  >
                    Mark Reviewed
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStatus(app.id, app.candidateName, 'Flagged')}
                    className="btn-secondary px-4 py-2 text-xs"
                  >
                    Flag for Manual Check
                  </button>
                </div>
                <Link to={`/recruiter/candidates/${app.id}`} className="link text-xs">
                  Open full candidate profile →
                </Link>
              </div>
            </article>
          );
        })}
        {shown.length === 0 && (
          <div className="yg-card p-8 text-center text-sm text-brand-900/60">
            No applications match the selected screening status.
          </div>
        )}
      </div>
    </div>
  );
}
