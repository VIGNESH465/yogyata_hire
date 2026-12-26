import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import { APPLICATION_STAGES, Application } from '../../types';
import { PageHeader } from '../../components/common/PageHeader';
import { SearchBar } from '../../components/common/SearchBar';
import { FilterSelect } from '../../components/common/FilterSelect';
import { DataTable, type Column } from '../../components/common/DataTable';
import { StatusBadge } from '../../components/common/StatusBadge';
import { EmptyState } from '../../components/common/EmptyState';
import { formatDate } from '../../utils/format';

type SortOption = 'newest' | 'oldest' | 'name-asc' | 'score-desc' | 'score-asc';

export function ApplicantManagementPage() {
  const { applications, jobs } = useAppData();
  const [search, setSearch] = useState('');
  const [jobFilter, setJobFilter] = useState('');
  const [stageFilter, setStageFilter] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('newest');

  const hasFilters = Boolean(search.trim() || jobFilter || stageFilter || sortBy !== 'newest');

  const filtered = applications
    .filter((a) => {
      const hay = `${a.candidateName} ${a.candidateEmail} ${a.skills.join(' ')}`.toLowerCase();
      return (
        (!search.trim() || hay.includes(search.trim().toLowerCase())) &&
        (!jobFilter || a.jobId === jobFilter) &&
        (!stageFilter || a.stage === stageFilter)
      );
    })
    .sort((a, b) => {
      switch (sortBy) {
        case 'oldest':
          return new Date(a.appliedAt).getTime() - new Date(b.appliedAt).getTime();
        case 'name-asc':
          return a.candidateName.localeCompare(b.candidateName);
        case 'score-desc':
          return b.screeningScore - a.screeningScore;
        case 'score-asc':
          return a.screeningScore - b.screeningScore;
        case 'newest':
        default:
          return new Date(b.appliedAt).getTime() - new Date(a.appliedAt).getTime();
      }
    });

  const clearFilters = () => {
    setSearch('');
    setJobFilter('');
    setStageFilter('');
    setSortBy('newest');
  };

  const columns: Column<Application>[] = [
    {
      key: 'candidate',
      header: 'Candidate',
      render: (a) => (
        <div>
          <Link
            to={`/recruiter/candidates/${a.id}`}
            className="font-bold text-brand-900 hover:text-brand-600 hover:underline"
          >
            {a.candidateName}
          </Link>
          <p className="text-xs text-brand-900/55">{a.candidateEmail}</p>
        </div>
      ),
    },
    {
      key: 'job',
      header: 'Role',
      render: (a) => {
        const job = jobs.find((j) => j.id === a.jobId);
        return <span className="font-medium text-brand-900/80">{job?.title ?? 'Role'}</span>;
      },
    },
    {
      key: 'match',
      header: 'Screening Match',
      render: (a) => (
        <span className="rounded-full bg-brand-50 px-2.5 py-1 text-xs font-bold text-brand-700">
          {a.screeningScore}%
        </span>
      ),
    },
    {
      key: 'applied',
      header: 'Applied',
      render: (a) => <span className="text-brand-900/65">{formatDate(a.appliedAt)}</span>,
    },
    {
      key: 'stage',
      header: 'Stage',
      render: (a) => <StatusBadge status={a.stage} />,
    },
    {
      key: 'action',
      header: '',
      render: (a) => (
        <Link to={`/recruiter/candidates/${a.id}`} className="btn-secondary px-3 py-1.5 text-xs">
          Profile
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Applicant Management"
        subtitle="Filter, search, sort, and inspect every candidate moving through your hiring pipeline."
      />

      <div className="yg-card mb-4 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2 lg:col-span-1">
          <SearchBar value={search} onChange={setSearch} placeholder="Search candidate name, email, or skill…" />
        </div>
        <FilterSelect
          label="All jobs"
          value={jobFilter}
          onChange={setJobFilter}
          options={jobs.map((j) => ({ label: j.title, value: j.id }))}
        />
        <FilterSelect
          label="All stages"
          value={stageFilter}
          onChange={setStageFilter}
          options={[...APPLICATION_STAGES, 'Rejected', 'Withdrawn']}
        />
        <select
          aria-label="Sort applicants"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as SortOption)}
          className="input"
        >
          <option value="newest">Sort: Newest application</option>
          <option value="oldest">Sort: Oldest application</option>
          <option value="name-asc">Sort: Name A–Z</option>
          <option value="score-desc">Sort: Screening score high to low</option>
          <option value="score-asc">Sort: Screening score low to high</option>
        </select>
      </div>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-medium text-brand-900/55">
          Showing {filtered.length} of {applications.length}{' '}
          {applications.length === 1 ? 'applicant' : 'applicants'}
        </p>
        {hasFilters && (
          <button type="button" onClick={clearFilters} className="link text-xs">
            Clear filters
          </button>
        )}
      </div>

      <DataTable
        data={filtered}
        columns={columns}
        rowKey={(a) => a.id}
        emptyState={
          <EmptyState
            title="No applicants match"
            description="Try clearing your search or choosing a different job, stage, or sort option."
            action={
              hasFilters ? (
                <button type="button" onClick={clearFilters} className="btn-secondary">
                  Clear filters
                </button>
              ) : undefined
            }
          />
        }
        renderMobileCard={(a) => {
          const job = jobs.find((j) => j.id === a.jobId);
          return (
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <Link
                    to={`/recruiter/candidates/${a.id}`}
                    className="font-bold text-brand-900 hover:text-brand-600 hover:underline"
                  >
                    {a.candidateName}
                  </Link>
                  <p className="break-all text-xs text-brand-900/55">{a.candidateEmail}</p>
                </div>
                <StatusBadge status={a.stage} />
              </div>
              <dl className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <dt className="text-brand-900/50">Role</dt>
                  <dd className="font-medium text-brand-900/80">{job?.title ?? 'Role'}</dd>
                </div>
                <div>
                  <dt className="text-brand-900/50">Applied</dt>
                  <dd className="font-medium text-brand-900/80">{formatDate(a.appliedAt)}</dd>
                </div>
                <div>
                  <dt className="text-brand-900/50">Screening match</dt>
                  <dd className="font-semibold text-brand-700">{a.screeningScore}%</dd>
                </div>
              </dl>
              <Link to={`/recruiter/candidates/${a.id}`} className="btn-secondary px-3 py-1.5 text-xs">
                Profile
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          );
        }}
      />
    </div>
  );
}
