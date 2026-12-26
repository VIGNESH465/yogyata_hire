import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  MapPin,
  Briefcase,
  Bookmark,
  BookmarkCheck,
  SlidersHorizontal,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import { useToast } from '../../context/ToastContext';
import { useDebounce } from '../../hooks/useDebounce';
import { PageHeader } from '../../components/common/PageHeader';
import { SearchBar } from '../../components/common/SearchBar';
import { FilterSelect } from '../../components/common/FilterSelect';
import { Pagination } from '../../components/common/Pagination';
import { EmptyState } from '../../components/common/EmptyState';
import { StatusBadge } from '../../components/common/StatusBadge';
import { DeadlineBadge } from '../../components/common/DeadlineBadge';
import { Tabs } from '../../components/common/Tabs';
import { compareSkills } from '../../utils/screening';
import { cn } from '../../utils/cn';

export function BrowseJobsPage() {
  const { jobs, applications, savedJobIds, toggleSaveJob, candidateProfile } = useAppData();
  const { showToast } = useToast();
  const [tab, setTab] = useState<'all' | 'saved'>('all');
  const [query, setQuery] = useState('');
  const [type, setType] = useState('');
  const [location, setLocation] = useState('');
  const [experience, setExperience] = useState('');
  const [skill, setSkill] = useState('');
  const [page, setPage] = useState(1);
  const [showFilters, setShowFilters] = useState(false);

  const activeFilterCount =
    [type, location, experience, skill].filter(Boolean).length + (query.trim() ? 1 : 0);

  const debounced = useDebounce(query, 180).trim().toLowerCase();
  const published = jobs.filter((j) => j.status === 'Published' && !j.archivedAt);
  const source = tab === 'saved' ? published.filter((j) => savedJobIds.includes(j.id)) : published;

  const types = [...new Set(published.map((j) => j.type))];
  const locations = [...new Set(published.map((j) => j.location))];
  const experiences = [...new Set(published.map((j) => j.experience))];
  const allSkills = [...new Set(published.flatMap((j) => j.skills))].sort();

  const filtered = source.filter((j) => {
    const hay = [j.title, j.company, j.category, j.location, ...j.skills].join(' ').toLowerCase();
    return (
      (!debounced || hay.includes(debounced)) &&
      (!type || j.type === type) &&
      (!location || j.location === location) &&
      (!experience || j.experience === experience) &&
      (!skill || j.skills.includes(skill))
    );
  });

  const perPage = 4;
  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const curPage = Math.min(page, totalPages);
  const paged = filtered.slice((curPage - 1) * perPage, curPage * perPage);

  const resetFilters = () => {
    setQuery('');
    setType('');
    setLocation('');
    setExperience('');
    setSkill('');
    setPage(1);
  };

  return (
    <div>
      <PageHeader
        title="Browse Jobs"
        subtitle="Discover, filter, and bookmark open roles matched to your skills."
      />

      <div className="mb-4">
        <Tabs
          activeId={tab}
          onChange={(id) => {
            setTab(id as 'all' | 'saved');
            setPage(1);
          }}
          tabs={[
            { id: 'all', label: 'All open roles', count: published.length },
            { id: 'saved', label: 'Saved jobs', count: published.filter((j) => savedJobIds.includes(j.id)).length },
          ]}
        />
      </div>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-medium text-brand-900/60">
          Showing <strong className="text-brand-900">{filtered.length}</strong>{' '}
          {filtered.length === 1 ? 'role' : 'roles'}
          {activeFilterCount > 0
            ? ` · ${activeFilterCount} active filter${activeFilterCount === 1 ? '' : 's'}`
            : ''}
        </p>
        <button
          type="button"
          onClick={() => setShowFilters((v) => !v)}
          aria-expanded={showFilters}
          className="btn-secondary px-3.5 py-2 text-xs lg:hidden"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          {showFilters ? 'Hide filters' : 'Show filters'}
          {activeFilterCount > 0 && (
            <span className="rounded-full bg-brand-600 px-1.5 text-[10px] font-bold text-white">
              {activeFilterCount}
            </span>
          )}
        </button>
      </div>

      <div className={cn('yg-card mb-6 p-4', !showFilters && 'hidden lg:block')}>
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <SearchBar
              value={query}
              onChange={(v) => {
                setQuery(v);
                setPage(1);
              }}
              placeholder="Search job title, company, or skill…"
            />
          </div>
          <FilterSelect
            label="All job types"
            value={type}
            onChange={(v) => {
              setType(v);
              setPage(1);
            }}
            options={types}
            className="sm:w-full"
          />
          <FilterSelect
            label="All locations"
            value={location}
            onChange={(v) => {
              setLocation(v);
              setPage(1);
            }}
            options={locations}
            className="sm:w-full"
          />
          <FilterSelect
            label="All experience"
            value={experience}
            onChange={(v) => {
              setExperience(v);
              setPage(1);
            }}
            options={experiences}
            className="sm:w-full"
          />
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <FilterSelect
            label="Filter by skill"
            value={skill}
            onChange={(v) => {
              setSkill(v);
              setPage(1);
            }}
            options={allSkills}
            className="sm:w-52"
          />
          {(query || type || location || experience || skill) && (
            <button type="button" onClick={resetFilters} className="btn-ghost text-xs">
              Clear filters
            </button>
          )}
        </div>
      </div>

      {paged.length === 0 ? (
        <EmptyState
          icon={Briefcase}
          title={tab === 'saved' ? 'No saved jobs yet' : 'No jobs match your filters'}
          description={
            tab === 'saved'
              ? 'Bookmark positions you want to revisit later.'
              : 'Try broadening your search keywords or clearing active filters.'
          }
          action={
            <button
              type="button"
              onClick={() => {
                setTab('all');
                resetFilters();
              }}
              className="btn-secondary"
            >
              Show all jobs
            </button>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {paged.map((job) => {
            const alreadyApplied = applications.some(
              (a) =>
                a.jobId === job.id &&
                a.stage !== 'Withdrawn' &&
                (a.candidateEmail === candidateProfile.email || a.id === 'app-201'),
            );
            const saved = savedJobIds.includes(job.id);
            const { matched, missing } = compareSkills(job.skills, candidateProfile.skills);
            const matchedSet = new Set(matched.map((s) => s.toLowerCase()));
            return (
              <article key={job.id} className="yg-card-hover flex flex-col justify-between p-6">
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="text-xs font-semibold text-brand-600">{job.category}</span>
                      <h3 className="mt-1 font-display text-lg font-extrabold text-brand-900">
                        {job.title}
                      </h3>
                      <p className="text-sm font-medium text-brand-900/65">{job.company}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      {alreadyApplied ? (
                        <StatusBadge status="Applied" className="border-emerald-200 bg-emerald-50 text-emerald-700" />
                      ) : (
                        <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-semibold text-brand-700">
                          {job.type}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          toggleSaveJob(job.id);
                          showToast(saved ? 'Removed bookmark' : 'Job bookmarked', 'info', job.title);
                        }}
                        aria-label={saved ? 'Remove bookmark' : 'Save job'}
                        className={`grid h-8 w-8 place-items-center rounded-lg border transition-colors ${
                          saved
                            ? 'border-brand-300 bg-brand-50 text-brand-700'
                            : 'border-brand-100 text-brand-900/45 hover:border-brand-300 hover:text-brand-700'
                        }`}
                      >
                        {saved ? <BookmarkCheck className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  <p className="mt-3 line-clamp-2 text-sm text-brand-900/70">{job.description}</p>

                  <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-semibold text-brand-900/70">
                      Required skills:
                    </span>
                    <span
                      className={cn(
                        'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold',
                        missing.length === 0
                          ? 'bg-emerald-50 text-emerald-700'
                          : matched.length > 0
                            ? 'bg-brand-50 text-brand-700'
                            : 'bg-amber-50 text-amber-800',
                      )}
                    >
                      <CheckCircle2 className="h-3 w-3" />
                      You match {matched.length} of {job.skills.length}
                    </span>
                    <span className="inline-flex items-center gap-1 text-brand-900/55">
                      <Clock className="h-3.5 w-3.5" />
                      {job.experience}
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {job.skills.map((sk) => {
                      const hasSkill = matchedSet.has(sk.toLowerCase());
                      return (
                        <span
                          key={sk}
                          className={cn(
                            'rounded-full px-2.5 py-1 text-xs font-medium',
                            hasSkill
                              ? 'bg-emerald-50 text-emerald-800 ring-1 ring-inset ring-emerald-200'
                              : 'bg-brand-50 text-brand-800/80',
                          )}
                          title={hasSkill ? 'Skill on your profile' : 'Add this skill to your profile if you have it'}
                        >
                          {sk}
                        </span>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-brand-100 pt-4">
                  <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-brand-900/60">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5" />
                      {job.location} ({job.workMode})
                    </span>
                    <DeadlineBadge date={job.deadline} prefix="Apply by" />
                  </div>
                  <Link to={`/candidate/jobs/${job.id}`} className="btn px-4 py-2 text-xs">
                    View details
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <div className="mt-6">
        <Pagination page={curPage} totalPages={totalPages} totalItems={filtered.length} onChange={setPage} />
      </div>
    </div>
  );
}
