import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, MapPin, Search, X } from 'lucide-react';
import { jobService } from '../../services/jobService';
import type { EmploymentType, JobResponse } from '../../types/api';
import { PageHeader } from '../../components/common/PageHeader';
import { LoadingState } from '../../components/common/LoadingState';
import { ErrorState } from '../../components/common/ErrorState';
import { EmptyState } from '../../components/common/EmptyState';
import { formatDate } from '../../utils/format';

type SearchMode = 'all' | 'company' | 'role';

export function BrowseJobsPage() {
  const [allJobs, setAllJobs] = useState<JobResponse[]>([]);
  const [search, setSearch] = useState('');
  const [searchMode, setSearchMode] = useState<SearchMode>('all');
  const [selectedCompany, setSelectedCompany] = useState('');
  const [selectedRole, setSelectedRole] = useState('');
  const [employmentType, setEmploymentType] = useState<EmploymentType | ''>('');
  const [remoteOnly, setRemoteOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await jobService.listPublicJobs({ page_size: 100 });
      setAllJobs(res.items);
    } catch (err) {
      setError((err as Error).message || 'Could not load jobs.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // Build currently hiring companies list
  const hiringCompanies = useMemo(() => {
    const map = new Map<string, { name: string; location: string; openings: number; roles: string[] }>();
    allJobs.forEach((job) => {
      const name = (job.company_name || 'Employer').trim();
      const existing = map.get(name);
      if (existing) {
        existing.openings += 1;
        if (!existing.roles.includes(job.title)) existing.roles.push(job.title);
      } else {
        map.set(name, {
          name,
          location: job.company_location || job.location,
          openings: 1,
          roles: [job.title],
        });
      }
    });
    return Array.from(map.values()).sort((a, b) => b.openings - a.openings || a.name.localeCompare(b.name));
  }, [allJobs]);

  const roleOptions = useMemo(() => {
    return Array.from(new Set(allJobs.map((j) => j.title))).sort((a, b) => a.localeCompare(b));
  }, [allJobs]);

  const filteredJobs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allJobs.filter((job) => {
      const comp = (job.company_name || 'Employer').toLowerCase();
      const title = job.title.toLowerCase();
      const skills = job.required_skills.join(' ').toLowerCase();

      if (q) {
        if (searchMode === 'company' && !comp.includes(q)) return false;
        if (searchMode === 'role' && !title.includes(q) && !skills.includes(q)) return false;
        if (searchMode === 'all' && !comp.includes(q) && !title.includes(q) && !skills.includes(q)) return false;
      }
      if (selectedCompany && (job.company_name || 'Employer') !== selectedCompany) return false;
      if (selectedRole && job.title !== selectedRole) return false;
      if (employmentType && job.employment_type !== employmentType) return false;
      if (remoteOnly && !job.is_remote) return false;
      return true;
    });
  }, [allJobs, search, searchMode, selectedCompany, selectedRole, employmentType, remoteOnly]);

  const hasFilters = Boolean(search || selectedCompany || selectedRole || employmentType || remoteOnly);

  const clearFilters = () => {
    setSearch('');
    setSelectedCompany('');
    setSelectedRole('');
    setEmploymentType('');
    setRemoteOnly(false);
    setSearchMode('all');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Explore Jobs"
        subtitle="Search companies and specific roles, then browse currently hiring companies below."
      />

      {/* Search Bar with Company & Role Filter Options */}
      <div className="yg-card space-y-3 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[240px] flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-900/40" />
            <input
              className="input pl-9"
              placeholder={
                searchMode === 'company'
                  ? 'Search by company name...'
                  : searchMode === 'role'
                    ? 'Search by specific role or skill...'
                    : 'Search companies, specific roles, or skills...'
              }
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <select
            className="input w-44 text-sm"
            value={searchMode}
            onChange={(e) => setSearchMode(e.target.value as SearchMode)}
          >
            <option value="all">Search: All</option>
            <option value="company">Search: Company</option>
            <option value="role">Search: Specific Role</option>
          </select>

          <select
            className="input w-48 text-sm"
            value={selectedRole}
            onChange={(e) => setSelectedRole(e.target.value)}
          >
            <option value="">All Roles</option>
            {roleOptions.map((role) => (
              <option key={role} value={role}>{role}</option>
            ))}
          </select>

          <select
            className="input w-48 text-sm"
            value={selectedCompany}
            onChange={(e) => setSelectedCompany(e.target.value)}
          >
            <option value="">All Companies</option>
            {hiringCompanies.map((c) => (
              <option key={c.name} value={c.name}>{c.name} ({c.openings})</option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <select
              className="input w-40 py-1.5 text-xs"
              value={employmentType}
              onChange={(e) => setEmploymentType(e.target.value as EmploymentType | '')}
            >
              <option value="">All job types</option>
              <option value="full_time">Full-time</option>
              <option value="part_time">Part-time</option>
              <option value="internship">Internship</option>
              <option value="contract">Contract</option>
              <option value="freelance">Freelance</option>
            </select>
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-brand-900">
              <input type="checkbox" checked={remoteOnly} onChange={(e) => setRemoteOnly(e.target.checked)} />
              Remote only
            </label>
          </div>
          {hasFilters && (
            <button type="button" onClick={clearFilters} className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:underline">
              <X className="h-3.5 w-3.5" /> Clear filters
            </button>
          )}
        </div>
      </div>

      {/* Currently Hiring Companies */}
      {!loading && !error && hiringCompanies.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-display text-lg font-extrabold text-brand-900">
              <Building2 className="h-5 w-5 text-brand-600" />
              Currently Hiring Companies ({hiringCompanies.length})
            </h2>
            {selectedCompany && (
              <button
                type="button"
                onClick={() => setSelectedCompany('')}
                className="text-xs font-semibold text-brand-600 hover:underline"
              >
                Show all companies
              </button>
            )}
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {hiringCompanies.map((company) => {
              const active = selectedCompany === company.name;
              return (
                <button
                  key={company.name}
                  type="button"
                  onClick={() => setSelectedCompany(active ? '' : company.name)}
                  className={`rounded-2xl border p-4 text-left transition ${
                    active
                      ? 'border-brand-600 bg-brand-50 shadow-sm'
                      : 'border-brand-100 bg-white hover:border-brand-300 hover:bg-brand-50/40'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-display text-base font-bold text-brand-900">
                        {company.name}
                      </p>
                      <p className="mt-0.5 flex items-center gap-1 text-xs text-brand-900/60">
                        <MapPin className="h-3 w-3 shrink-0" />
                        <span className="truncate">{company.location}</span>
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                      {company.openings} role{company.openings > 1 ? 's' : ''}
                    </span>
                  </div>
                  <p className="mt-2 truncate text-xs text-brand-900/65">
                    Hiring: {company.roles.slice(0, 3).join(', ')}
                  </p>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Matching Job Listings */}
      <section className="space-y-3">
        <h2 className="font-display text-lg font-extrabold text-brand-900">
          Open Positions ({filteredJobs.length})
        </h2>
        {loading ? (
          <LoadingState label="Loading published jobs..." />
        ) : error ? (
          <ErrorState message={error} onRetry={load} />
        ) : filteredJobs.length === 0 ? (
          <EmptyState
            title="No jobs match your filters"
            description="Try searching a different company name or role, or clear filters."
            action={hasFilters ? <button type="button" onClick={clearFilters} className="btn-secondary text-xs">Clear Filters</button> : undefined}
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {filteredJobs.map((job) => (
              <article key={job.id} className="yg-card flex flex-col justify-between p-6">
                <div>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h3 className="font-display text-lg font-extrabold text-brand-900">{job.title}</h3>
                      <p className="text-sm font-medium text-brand-700">{job.company_name ?? 'Employer'}</p>
                    </div>
                    <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-semibold capitalize text-brand-700">
                      {job.employment_type.replace('_', ' ')}
                    </span>
                  </div>
                  <p className="mt-2 flex items-center gap-1.5 text-xs text-brand-900/60">
                    <MapPin className="h-3.5 w-3.5" />
                    {job.location}{job.is_remote ? ' · Remote' : ''}
                    {job.openings_count > 0 ? ` · ${job.openings_count} vacanc${job.openings_count === 1 ? 'y' : 'ies'}` : ''}
                    {job.application_deadline ? ` · Deadline: ${formatDate(job.application_deadline)}` : ''}
                  </p>
                  <p className="mt-3 line-clamp-2 text-sm text-brand-900/75">{job.description}</p>
                  {job.required_skills.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {job.required_skills.slice(0, 6).map((s) => (
                        <span key={s} className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                          {s}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <div className="mt-5 flex items-center justify-between border-t border-brand-100 pt-4">
                  <Link to={`/candidate/jobs/${job.id}`} className="link text-xs">View details</Link>
                  <Link to={`/candidate/apply/${job.id}`} className="btn py-2 text-xs">Apply now</Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
