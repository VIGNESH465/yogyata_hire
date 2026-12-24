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

export function ApplicantManagementPage() {
  const { applications, jobs } = useAppData();
  const [search, setSearch] = useState('');
  const [jobFilter, setJobFilter] = useState('');
  const [stageFilter, setStageFilter] = useState('');

  const filtered = applications.filter((a) => {
    const hay = `${a.candidateName} ${a.candidateEmail} ${a.skills.join(' ')}`.toLowerCase();
    return (
      (!search.trim() || hay.includes(search.trim().toLowerCase())) &&
      (!jobFilter || a.jobId === jobFilter) &&
      (!stageFilter || a.stage === stageFilter)
    );
  });

  const columns: Column<Application>[] = [
    {
      key: 'candidate',
      header: 'Candidate',
      render: (a) => (
        <div>
          <p className="font-bold text-brand-900">{a.candidateName}</p>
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
        subtitle="Filter, search, and inspect every candidate moving through your hiring pipeline."
      />

      <div className="yg-card mb-6 flex flex-col gap-3 p-4 lg:flex-row">
        <SearchBar value={search} onChange={setSearch} placeholder="Search candidate name, email, or skill…" />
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
          options={[...APPLICATION_STAGES, 'Rejected']}
        />
      </div>

      <DataTable
        data={filtered}
        columns={columns}
        rowKey={(a) => a.id}
        emptyState={
          <EmptyState
            title="No applicants match"
            description="Try clearing your search or choosing a different job filter."
          />
        }
      />
    </div>
  );
}
