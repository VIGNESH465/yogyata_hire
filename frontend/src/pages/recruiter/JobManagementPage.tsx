import { useState } from 'react';
import { Link } from 'react-router-dom';
import { PlusCircle, Pencil, CheckCircle2, Archive, PauseCircle } from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import { useToast } from '../../context/ToastContext';
import { PageHeader } from '../../components/common/PageHeader';
import { SearchBar } from '../../components/common/SearchBar';
import { FilterSelect } from '../../components/common/FilterSelect';
import { DataTable, type Column } from '../../components/common/DataTable';
import { StatusBadge } from '../../components/common/StatusBadge';
import { Modal } from '../../components/common/Modal';
import { EmptyState } from '../../components/common/EmptyState';
import { Job, JobStatus } from '../../types';
import { formatDate } from '../../utils/format';

export function JobManagementPage() {
  const { jobs, updateJobStatus, updateJob } = useAppData();
  const { showToast } = useToast();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [editing, setEditing] = useState<Job | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editLocation, setEditLocation] = useState('');
  const [editDeadline, setEditDeadline] = useState('');

  const filtered = jobs.filter(
    (j) =>
      (!search.trim() ||
        `${j.title} ${j.department} ${j.location}`.toLowerCase().includes(search.trim().toLowerCase())) &&
      (!statusFilter || j.status === statusFilter),
  );

  const openEdit = (job: Job) => {
    setEditing(job);
    setEditTitle(job.title);
    setEditLocation(job.location);
    setEditDeadline(job.deadline);
  };

  const saveEdit = () => {
    if (!editing || !editTitle.trim()) return;
    updateJob(editing.id, { title: editTitle.trim(), location: editLocation.trim(), deadline: editDeadline });
    showToast('Job updated', 'success', `Saved changes to ${editTitle.trim()}.`);
    setEditing(null);
  };

  const changeStatus = (job: Job, next: JobStatus) => {
    updateJobStatus(job.id, next);
    showToast(`Job ${next.toLowerCase()}`, 'success', `${job.title} is now ${next}.`);
  };

  const columns: Column<Job>[] = [
    {
      key: 'title',
      header: 'Role',
      render: (j) => (
        <div>
          <p className="font-bold text-brand-900">{j.title}</p>
          <p className="text-xs text-brand-900/55">{j.department} · {j.type}</p>
        </div>
      ),
    },
    {
      key: 'location',
      header: 'Location',
      render: (j) => <span className="text-brand-900/80">{j.location} ({j.workMode})</span>,
    },
    {
      key: 'applicants',
      header: 'Applicants',
      render: (j) => <span className="font-semibold text-brand-700">{j.applicantCount ?? 0}</span>,
    },
    {
      key: 'deadline',
      header: 'Deadline',
      render: (j) => <span className="text-brand-900/70">{formatDate(j.deadline)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (j) => <StatusBadge status={j.status} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (j) => (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => openEdit(j)}
            className="btn-ghost px-2.5 py-1.5 text-xs"
            title="Edit job"
          >
            <Pencil className="h-3.5 w-3.5" />
            Edit
          </button>
          {j.status !== 'Published' && (
            <button
              type="button"
              onClick={() => changeStatus(j, 'Published')}
              className="btn-ghost px-2.5 py-1.5 text-xs text-emerald-700 hover:bg-emerald-50"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Publish
            </button>
          )}
          {j.status === 'Published' && (
            <button
              type="button"
              onClick={() => changeStatus(j, 'Paused')}
              className="btn-ghost px-2.5 py-1.5 text-xs text-amber-700 hover:bg-amber-50"
            >
              <PauseCircle className="h-3.5 w-3.5" />
              Pause
            </button>
          )}
          {j.status !== 'Closed' && (
            <button
              type="button"
              onClick={() => changeStatus(j, 'Closed')}
              className="btn-ghost px-2.5 py-1.5 text-xs text-rose-700 hover:bg-rose-50"
            >
              <Archive className="h-3.5 w-3.5" />
              Close
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Job Management"
        subtitle="Create, edit, publish, and close job postings across your organization."
        actions={
          <Link to="/recruiter/jobs/create" className="btn">
            <PlusCircle className="h-4 w-4" />
            Create Job
          </Link>
        }
      />

      <div className="yg-card mb-6 flex flex-col gap-3 p-4 sm:flex-row">
        <SearchBar value={search} onChange={setSearch} placeholder="Search job title, department, or location…" />
        <FilterSelect label="All statuses" value={statusFilter} onChange={setStatusFilter} options={['Published', 'Paused', 'Draft', 'Closed']} />
      </div>

      <DataTable
        data={filtered}
        columns={columns}
        rowKey={(j) => j.id}
        emptyState={
          <EmptyState
            title="No job listings found"
            description="Create a new job posting or adjust your filters."
            action={<Link to="/recruiter/jobs/create" className="btn">Create Job</Link>}
          />
        }
      />

      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title="Edit job posting">
        <div className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-brand-900/75">Job title</label>
            <input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} className="input" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-brand-900/75">Location</label>
            <input value={editLocation} onChange={(e) => setEditLocation(e.target.value)} className="input" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-brand-900/75">Application deadline</label>
            <input type="date" value={editDeadline} onChange={(e) => setEditDeadline(e.target.value)} className="input" />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setEditing(null)} className="btn-secondary">Cancel</button>
            <button type="button" onClick={saveEdit} className="btn">Save changes</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
