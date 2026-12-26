import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  PlusCircle,
  Pencil,
  CheckCircle2,
  Archive,
  ArchiveRestore,
  PauseCircle,
  XCircle,
} from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import { useToast } from '../../context/ToastContext';
import { PageHeader } from '../../components/common/PageHeader';
import { SearchBar } from '../../components/common/SearchBar';
import { FilterSelect } from '../../components/common/FilterSelect';
import { DataTable, type Column } from '../../components/common/DataTable';
import { StatusBadge } from '../../components/common/StatusBadge';
import { EmptyState } from '../../components/common/EmptyState';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { Tabs } from '../../components/common/Tabs';
import { Job, JobStatus } from '../../types';
import { formatDate } from '../../utils/format';
import { getDeadlineInfo } from '../../utils/dates';

type PendingAction =
  | { kind: 'close'; job: Job }
  | { kind: 'archive'; job: Job }
  | { kind: 'restore'; job: Job }
  | null;

export function JobManagementPage() {
  const { jobs, updateJobStatus, archiveJob, restoreJob } = useAppData();
  const { showToast } = useToast();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [view, setView] = useState<'active' | 'archived'>('active');
  const [pendingAction, setPendingAction] = useState<PendingAction>(null);

  const isArchived = (job: Job) => Boolean(job.archivedAt);
  const archivedCount = jobs.filter(isArchived).length;
  const activeCount = jobs.length - archivedCount;

  const filtered = jobs.filter((job) => {
    const matchesView = view === 'archived' ? isArchived(job) : !isArchived(job);
    const query = search.trim().toLowerCase();
    const matchesSearch =
      !query || `${job.title} ${job.department} ${job.location}`.toLowerCase().includes(query);
    const matchesStatus = !statusFilter || job.status === statusFilter;
    return matchesView && matchesSearch && matchesStatus;
  });

  const changeStatus = (job: Job, next: JobStatus) => {
    updateJobStatus(job.id, next);
    showToast(`Job ${next.toLowerCase()}`, 'success', `${job.title} is now ${next}.`);
  };

  const confirmPendingAction = () => {
    if (!pendingAction) return;
    const { kind, job } = pendingAction;
    if (kind === 'close') {
      updateJobStatus(job.id, 'Closed');
      showToast('Job closed', 'success', `${job.title} is now closed to new applications.`);
    } else if (kind === 'archive') {
      archiveJob(job.id);
      showToast('Job archived', 'success', `${job.title} moved to Archived and hidden from candidates.`);
    } else {
      restoreJob(job.id);
      showToast('Job restored', 'success', `${job.title} moved back to active jobs.`);
    }
    setPendingAction(null);
  };

  const renderActions = (job: Job) => {
    if (isArchived(job)) {
      return (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setPendingAction({ kind: 'restore', job })}
            className="btn-ghost px-2.5 py-1.5 text-xs text-brand-700 hover:bg-brand-50"
          >
            <ArchiveRestore className="h-3.5 w-3.5" />
            Restore
          </button>
        </div>
      );
    }
    return (
      <div className="flex flex-wrap items-center gap-2">
        <Link
          to={`/recruiter/jobs/${job.id}/edit`}
          className="btn-ghost px-2.5 py-1.5 text-xs"
          title="Edit job"
        >
          <Pencil className="h-3.5 w-3.5" />
          Edit
        </Link>
        {job.status !== 'Published' && job.status !== 'Closed' && (
          <button
            type="button"
            onClick={() => changeStatus(job, 'Published')}
            className="btn-ghost px-2.5 py-1.5 text-xs text-emerald-700 hover:bg-emerald-50"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            Publish
          </button>
        )}
        {job.status === 'Published' && (
          <button
            type="button"
            onClick={() => changeStatus(job, 'Paused')}
            className="btn-ghost px-2.5 py-1.5 text-xs text-amber-700 hover:bg-amber-50"
          >
            <PauseCircle className="h-3.5 w-3.5" />
            Pause
          </button>
        )}
        {job.status !== 'Closed' && (
          <button
            type="button"
            onClick={() => setPendingAction({ kind: 'close', job })}
            className="btn-ghost px-2.5 py-1.5 text-xs text-rose-700 hover:bg-rose-50"
          >
            <XCircle className="h-3.5 w-3.5" />
            Close
          </button>
        )}
        <button
          type="button"
          onClick={() => setPendingAction({ kind: 'archive', job })}
          className="btn-ghost px-2.5 py-1.5 text-xs text-slate-700 hover:bg-slate-100"
        >
          <Archive className="h-3.5 w-3.5" />
          Archive
        </button>
      </div>
    );
  };

  const statusCell = (job: Job) => {
    const deadline = getDeadlineInfo(job.deadline);
    const showDeadlineState =
      !isArchived(job) && job.status === 'Published' && deadline.state !== 'None';
    return (
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge status={isArchived(job) ? 'Archived' : job.status} />
        {showDeadlineState && (
          <StatusBadge status={deadline.shortLabel} />
        )}
      </div>
    );
  };

  const columns: Column<Job>[] = [
    {
      key: 'title',
      header: 'Role',
      render: (job) => (
        <div>
          <Link
            to={`/recruiter/jobs/${job.id}/edit`}
            className="font-bold text-brand-900 hover:text-brand-600 hover:underline"
          >
            {job.title}
          </Link>
          <p className="text-xs text-brand-900/55">
            {job.department} · {job.type}
          </p>
        </div>
      ),
    },
    {
      key: 'location',
      header: 'Location',
      render: (job) => (
        <span className="text-brand-900/80">
          {job.location} ({job.workMode})
        </span>
      ),
    },
    {
      key: 'applicants',
      header: 'Applicants',
      render: (job) => <span className="font-semibold text-brand-700">{job.applicantCount ?? 0}</span>,
    },
    {
      key: 'deadline',
      header: 'Deadline',
      render: (job) => <span className="text-brand-900/70">{formatDate(job.deadline)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: statusCell,
    },
    {
      key: 'actions',
      header: 'Actions',
      render: renderActions,
    },
  ];

  const emptyState = (
    <EmptyState
      icon={Archive}
      title={view === 'archived' ? 'No archived jobs' : 'No job listings found'}
      description={
        view === 'archived'
          ? 'Jobs you archive will appear here. You can restore them at any time.'
          : 'Create a new job posting or adjust your search and status filters.'
      }
      action={
        view === 'archived' ? (
          <button type="button" className="btn-secondary" onClick={() => setView('active')}>
            View active jobs
          </button>
        ) : (
          <Link to="/recruiter/jobs/create" className="btn">
            Create Job
          </Link>
        )
      }
    />
  );

  return (
    <div>
      <PageHeader
        title="Job Management"
        subtitle="Create, edit, publish, close, and archive job postings across your organization."
        actions={
          <Link to="/recruiter/jobs/create" className="btn">
            <PlusCircle className="h-4 w-4" />
            Create Job
          </Link>
        }
      />

      <div className="mb-4">
        <Tabs
          tabs={[
            { id: 'active', label: 'Active jobs', count: activeCount },
            { id: 'archived', label: 'Archived', count: archivedCount },
          ]}
          activeId={view}
          onChange={(next) => {
            setView(next as 'active' | 'archived');
            setStatusFilter('');
          }}
        />
      </div>

      <div className="yg-card mb-6 flex flex-col gap-3 p-4 sm:flex-row">
        <SearchBar
          value={search}
          onChange={setSearch}
          placeholder="Search job title, department, or location…"
        />
        {view === 'active' && (
          <FilterSelect
            label="All statuses"
            value={statusFilter}
            onChange={setStatusFilter}
            options={['Published', 'Paused', 'Draft', 'Closed']}
          />
        )}
      </div>

      <p className="mb-3 text-xs font-medium text-brand-900/55">
        Showing {filtered.length} {filtered.length === 1 ? 'job' : 'jobs'}
        {view === 'archived' ? ' in Archived' : ''}.
      </p>

      <DataTable
        data={filtered}
        columns={columns}
        rowKey={(job) => job.id}
        emptyState={emptyState}
        renderMobileCard={(job) => (
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <Link
                  to={isArchived(job) ? '/recruiter/jobs' : `/recruiter/jobs/${job.id}/edit`}
                  className="font-bold text-brand-900 hover:text-brand-600 hover:underline"
                >
                  {job.title}
                </Link>
                <p className="text-xs text-brand-900/55">
                  {job.department} · {job.type}
                </p>
              </div>
              <StatusBadge status={isArchived(job) ? 'Archived' : job.status} />
            </div>
            <dl className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <dt className="text-brand-900/50">Location</dt>
                <dd className="font-medium text-brand-900/80">
                  {job.location} ({job.workMode})
                </dd>
              </div>
              <div>
                <dt className="text-brand-900/50">Applicants</dt>
                <dd className="font-semibold text-brand-700">{job.applicantCount ?? 0}</dd>
              </div>
              <div>
                <dt className="text-brand-900/50">Deadline</dt>
                <dd className="font-medium text-brand-900/80">{formatDate(job.deadline)}</dd>
              </div>
            </dl>
            {renderActions(job)}
          </div>
        )}
      />

      <ConfirmDialog
        open={Boolean(pendingAction)}
        title={
          pendingAction?.kind === 'close'
            ? 'Close this job?'
            : pendingAction?.kind === 'archive'
              ? 'Archive this job?'
              : 'Restore this job?'
        }
        description={
          pendingAction?.kind === 'close'
            ? `"${pendingAction.job.title}" will stop accepting new applications. Existing applicants and their progress remain unchanged.`
            : pendingAction?.kind === 'archive'
              ? `"${pendingAction?.job.title ?? ''}" will be hidden from active job lists and candidate job discovery. You can restore it from the Archived tab.`
              : `"${pendingAction?.job.title ?? ''}" will be moved back to active jobs with its previous status (${pendingAction?.job.status ?? 'Draft'}).`
        }
        confirmLabel={
          pendingAction?.kind === 'close'
            ? 'Close job'
            : pendingAction?.kind === 'archive'
              ? 'Archive job'
              : 'Restore job'
        }
        tone={pendingAction?.kind === 'restore' ? 'brand' : 'danger'}
        onConfirm={confirmPendingAction}
        onCancel={() => setPendingAction(null)}
      />
    </div>
  );
}
