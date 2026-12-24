import { useState } from 'react';
import { Link } from 'react-router-dom';
import { FileText, ArrowRight } from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import { useToast } from '../../context/ToastContext';
import { APPLICATION_STAGES } from '../../types';
import { PageHeader } from '../../components/common/PageHeader';
import { SearchBar } from '../../components/common/SearchBar';
import { FilterSelect } from '../../components/common/FilterSelect';
import { StatusBadge } from '../../components/common/StatusBadge';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { EmptyState } from '../../components/common/EmptyState';
import { formatDate, getStageIndex } from '../../utils/format';

export function MyApplicationsPage() {
  const { applications, jobs, candidateProfile, withdrawApplication } = useAppData();
  const { showToast } = useToast();
  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState('');
  const [withdrawId, setWithdrawId] = useState<string | null>(null);

  const mine = applications.filter(
    (a) => a.candidateEmail === candidateProfile.email || a.id === 'app-201',
  );

  const filtered = mine.filter((a) => {
    const job = jobs.find((j) => j.id === a.jobId);
    const hay = `${job?.title ?? ''} ${job?.company ?? ''}`.toLowerCase();
    return (!search.trim() || hay.includes(search.trim().toLowerCase())) && (!stageFilter || a.stage === stageFilter);
  });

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
        subtitle="Track submitted applications, inspect recruiter updates, or withdraw where permitted."
      />

      <div className="yg-card mb-6 flex flex-col gap-3 p-4 sm:flex-row">
        <SearchBar value={search} onChange={setSearch} placeholder="Search by role or company…" />
        <FilterSelect
          label="All stages"
          value={stageFilter}
          onChange={setStageFilter}
          options={[...APPLICATION_STAGES, 'Rejected', 'Withdrawn']}
        />
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No applications found"
          description="Browse open jobs and submit your first application to start tracking progress."
          action={<Link to="/candidate/jobs" className="btn">Browse Jobs</Link>}
        />
      ) : (
        <div className="space-y-4">
          {filtered.map((app) => {
            const job = jobs.find((j) => j.id === app.jobId);
            const idx = getStageIndex(app.stage, APPLICATION_STAGES);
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
                    {app.recruiterNote && (
                      <p className="mt-2 rounded-lg bg-brand-50/70 px-3 py-1.5 text-xs text-brand-900/75">
                        <strong>Recruiter update:</strong> {app.recruiterNote}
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
                    <Link to={`/candidate/applications/${app.id}`} className="btn-secondary px-3.5 py-2 text-xs">
                      View Details
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>

                {app.stage !== 'Withdrawn' && app.stage !== 'Rejected' && (
                  <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
                    {APPLICATION_STAGES.map((stage, i) => (
                      <div key={stage} className="text-[10px]">
                        <div className={`h-1.5 rounded-full ${i <= idx ? 'bg-brand-600' : 'bg-brand-100'}`} />
                        <span
                          className={`mt-1.5 block truncate font-medium ${
                            i === idx ? 'font-bold text-brand-700' : i < idx ? 'text-brand-900/80' : 'text-brand-900/40'
                          }`}
                        >
                          {stage}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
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
