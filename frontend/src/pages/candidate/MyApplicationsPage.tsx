import { useState } from 'react';
import { Link } from 'react-router-dom';
import { FileText, ArrowRight, CheckCircle2, Clock, XCircle } from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import { useToast } from '../../context/ToastContext';
import { APPLICATION_STAGES } from '../../types';
import { PageHeader } from '../../components/common/PageHeader';
import { SearchBar } from '../../components/common/SearchBar';
import { FilterSelect } from '../../components/common/FilterSelect';
import { StatusBadge } from '../../components/common/StatusBadge';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { EmptyState } from '../../components/common/EmptyState';
import { ApplicationProgress } from '../../components/candidate/ApplicationProgress';
import { formatDate, formatDateTime } from '../../utils/format';
import {
  getApplicationNextStep,
  getCandidateApplications,
  getLatestStageEvent,
  isTerminalStage,
} from '../../utils/candidate';

export function MyApplicationsPage() {
  const {
    applications,
    jobs,
    assessments,
    submissions,
    evaluations,
    offers,
    candidateProfile,
    withdrawApplication,
  } = useAppData();
  const { showToast } = useToast();
  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState('');
  const [withdrawId, setWithdrawId] = useState<string | null>(null);

  const mine = getCandidateApplications(applications, candidateProfile);

  const filtered = mine.filter((a) => {
    const job = jobs.find((j) => j.id === a.jobId);
    const hay = `${job?.title ?? ''} ${job?.company ?? ''}`.toLowerCase();
    return (
      (!search.trim() || hay.includes(search.trim().toLowerCase())) &&
      (!stageFilter || a.stage === stageFilter)
    );
  });

  const activeCount = mine.filter((a) => !isTerminalStage(a.stage)).length;
  const selectedCount = mine.filter((a) => a.stage === 'Selected').length;
  const closedCount = mine.filter((a) => isTerminalStage(a.stage)).length;

  const handleWithdraw = () => {
    if (!withdrawId) return;
    withdrawApplication(withdrawId);
    showToast('Application withdrawn', 'info', 'Your demo application status was updated.');
    setWithdrawId(null);
  };

  return (
    <div>
      <PageHeader
        title="My Applications"
        subtitle="Track application status, review your latest updates, and inspect the full timeline for each role."
      />

      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="yg-card flex items-center gap-3 p-4">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-600">
            <FileText className="h-5 w-5" />
          </span>
          <div>
            <p className="text-xs font-semibold text-brand-900/55">Total applications</p>
            <p className="font-display text-2xl font-extrabold text-brand-900">{mine.length}</p>
          </div>
        </div>
        <div className="yg-card flex items-center gap-3 p-4">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-sky-50 text-sky-600">
            <Clock className="h-5 w-5" />
          </span>
          <div>
            <p className="text-xs font-semibold text-brand-900/55">In progress</p>
            <p className="font-display text-2xl font-extrabold text-brand-900">{activeCount}</p>
          </div>
        </div>
        <div className="yg-card flex items-center gap-3 p-4">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-50 text-emerald-600">
            <CheckCircle2 className="h-5 w-5" />
          </span>
          <div>
            <p className="text-xs font-semibold text-brand-900/55">Selected</p>
            <p className="font-display text-2xl font-extrabold text-brand-900">{selectedCount}</p>
          </div>
        </div>
        <div className="yg-card flex items-center gap-3 p-4">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-slate-100 text-slate-600">
            <XCircle className="h-5 w-5" />
          </span>
          <div>
            <p className="text-xs font-semibold text-brand-900/55">Closed / withdrawn</p>
            <p className="font-display text-2xl font-extrabold text-brand-900">{closedCount}</p>
          </div>
        </div>
      </div>

      <div className="yg-card mb-6 flex flex-col gap-3 p-4 sm:flex-row">
        <SearchBar value={search} onChange={setSearch} placeholder="Search by role or company…" />
        <FilterSelect
          label="All stages"
          value={stageFilter}
          onChange={setStageFilter}
          options={[...APPLICATION_STAGES, 'Rejected', 'Withdrawn']}
        />
      </div>

      <p className="mb-3 text-xs font-medium text-brand-900/55">
        Showing {filtered.length} of {mine.length} application{mine.length === 1 ? '' : 's'}
        {stageFilter ? ` · Status: ${stageFilter}` : ''}.
      </p>

      {filtered.length === 0 ? (
        <EmptyState
          icon={FileText}
          title={mine.length === 0 ? 'No applications yet' : 'No applications match these filters'}
          description={
            mine.length === 0
              ? 'Browse open jobs and submit your first application to start tracking progress.'
              : 'Try a different search term or clear the status filter.'
          }
          action={<Link to="/candidate/jobs" className="btn">Browse Jobs</Link>}
        />
      ) : (
        <div className="space-y-4">
          {filtered.map((app) => {
            const job = jobs.find((j) => j.id === app.jobId);
            const latest = getLatestStageEvent(app);
            const nextStep = getApplicationNextStep(app, {
              submissions,
              evaluations,
              offers,
              assessments,
            });
            const canWithdraw = !['Selected', 'Rejected', 'Withdrawn'].includes(app.stage);
            return (
              <article key={app.id} className="yg-card-hover p-6">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                  <div>
                    <h3 className="font-display text-lg font-extrabold text-brand-900">
                      {job?.title ?? 'Open Role'}
                    </h3>
                    <p className="text-sm text-brand-900/65">
                      {job?.company ?? 'Organization'} · Applied {formatDate(app.appliedAt)}
                    </p>
                    {latest && (
                      <p className="mt-2 text-xs text-brand-900/65">
                        <strong className="font-semibold text-brand-900">Latest update:</strong>{' '}
                        {latest.note ?? `Moved to ${latest.stage}.`}{' '}
                        <span className="text-brand-900/45">
                          ({latest.by ?? 'System'} · {formatDateTime(latest.at)})
                        </span>
                      </p>
                    )}
                    {app.recruiterNote && app.recruiterNote !== latest?.note && (
                      <p className="mt-2 rounded-lg bg-brand-50/70 px-3 py-1.5 text-xs text-brand-900/75">
                        <strong>Recruiter note:</strong> {app.recruiterNote}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <StatusBadge status={app.stage} />
                    {canWithdraw && (
                      <button
                        type="button"
                        onClick={() => setWithdrawId(app.id)}
                        className="btn-ghost px-3 py-1.5 text-xs text-rose-600 hover:bg-rose-50"
                      >
                        Withdraw
                      </button>
                    )}
                    <Link
                      to={`/candidate/applications/${app.id}`}
                      className="btn-secondary px-3.5 py-2 text-xs"
                    >
                      View Details
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>

                <div className="mt-5 border-t border-brand-100 pt-5">
                  <ApplicationProgress app={app} nextStep={nextStep} compact />
                </div>
              </article>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(withdrawId)}
        title="Withdraw application?"
        description="Withdrawing removes this application from active review in the demo workflow."
        confirmLabel="Withdraw Application"
        tone="danger"
        onConfirm={handleWithdraw}
        onCancel={() => setWithdrawId(null)}
      />
    </div>
  );
}
