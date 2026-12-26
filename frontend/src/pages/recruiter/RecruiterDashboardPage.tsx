import { Link } from 'react-router-dom';
import {
  Briefcase,
  Users,
  CheckCircle2,
  ClipboardList,
  PlusCircle,
  ArrowRight,
  Award,
  Gift,
  CalendarClock,
  FileText,
} from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import { StatCard } from '../../components/common/StatCard';
import { StatusBadge } from '../../components/common/StatusBadge';
import { formatDate, formatDateTime } from '../../utils/format';
import { getDeadlineInfo } from '../../utils/dates';
import { getEffectiveOfferStatus } from '../../utils/offers';

const WEEKLY_APPLICANTS = [
  { week: 'W1', applicants: 12, screened: 9 },
  { week: 'W2', applicants: 18, screened: 15 },
  { week: 'W3', applicants: 15, screened: 14 },
  { week: 'W4', applicants: 24, screened: 20 },
  { week: 'W5', applicants: 21, screened: 19 },
  { week: 'W6', applicants: 29, screened: 25 },
];

interface DeadlineItem {
  id: string;
  type: 'Job deadline' | 'Assessment';
  title: string;
  context: string;
  date: string;
  days: number;
  label: string;
  shortLabel: string;
  to: string;
}

export function RecruiterDashboardPage() {
  const { jobs, applications, assessments, submissions, decisions, offers, recruiterProfile } =
    useAppData();

  const activeJobs = jobs.filter((j) => !j.archivedAt);
  const totalJobs = activeJobs.length;
  const publishedJobs = activeJobs.filter((j) => j.status === 'Published').length;
  const totalApplicants = applications.length;
  const shortlisted = applications.filter((a) =>
    ['Shortlisted', 'Assessment Pending', 'Assessment Completed', 'Interview', 'Selected'].includes(a.stage),
  ).length;
  const pendingEval = submissions.filter((s) => s.status === 'Waiting for evaluation').length;
  const pendingOffers = offers.filter((o) => getEffectiveOfferStatus(o) === 'Pending').length;
  const selectedCandidates = applications.filter((a) => a.stage === 'Selected').length;

  const jobTitleById = new Map(jobs.map((j) => [j.id, j.title]));

  const recentApplications = [...applications]
    .sort((a, b) => new Date(b.appliedAt).getTime() - new Date(a.appliedAt).getTime())
    .slice(0, 5);

  const deadlines: DeadlineItem[] = [
    ...activeJobs
      .filter((job) => job.status === 'Published')
      .map((job) => {
        const info = getDeadlineInfo(job.deadline);
        return {
          id: `job-${job.id}`,
          type: 'Job deadline' as const,
          title: job.title,
          context: `${job.applicantCount ?? 0} applicants`,
          date: job.deadline,
          days: info.days ?? 0,
          label: info.label,
          shortLabel: info.shortLabel,
          to: '/recruiter/jobs',
        };
      }),
    ...assessments
      .filter((assessment) => assessment.status === 'Active')
      .map((assessment) => {
        const info = getDeadlineInfo(assessment.dueDate);
        return {
          id: `asm-${assessment.id}`,
          type: 'Assessment' as const,
          title: assessment.title,
          context: `${assessment.assignedCandidateIds.length} assigned`,
          date: assessment.dueDate,
          days: info.days ?? 0,
          label: info.label,
          shortLabel: info.shortLabel,
          to: '/recruiter/assessments',
        };
      }),
  ]
    .filter((item) => item.days >= 0)
    .sort((a, b) => a.days - b.days)
    .slice(0, 6);

  const pipelineData = [
    { stage: 'Applied', count: applications.filter((a) => a.stage === 'Applied').length },
    { stage: 'Screening', count: applications.filter((a) => a.stage === 'AI Screening').length },
    { stage: 'Shortlisted', count: applications.filter((a) => a.stage === 'Shortlisted').length },
    {
      stage: 'Assessment',
      count: applications.filter(
        (a) => a.stage === 'Assessment Pending' || a.stage === 'Assessment Completed',
      ).length,
    },
    { stage: 'Interview', count: applications.filter((a) => a.stage === 'Interview').length },
    { stage: 'Selected', count: applications.filter((a) => a.stage === 'Selected').length },
  ];

  const maxFunnel = Math.max(1, ...pipelineData.map((d) => d.count));
  const maxWeekly = Math.max(1, ...WEEKLY_APPLICANTS.map((d) => d.applicants));

  // Build crisp SVG area chart paths for weekly inflow vs screened
  const chartW = 360;
  const chartH = 160;
  const padX = 24;
  const padY = 18;
  const innerW = chartW - padX * 2;
  const innerH = chartH - padY * 2;
  const stepX = innerW / Math.max(1, WEEKLY_APPLICANTS.length - 1);

  const applicantPoints = WEEKLY_APPLICANTS.map((d, i) => ({
    x: padX + i * stepX,
    y: padY + innerH - (d.applicants / maxWeekly) * innerH,
    ...d,
  }));
  const screenedPoints = WEEKLY_APPLICANTS.map((d, i) => ({
    x: padX + i * stepX,
    y: padY + innerH - (d.screened / maxWeekly) * innerH,
  }));

  const appLine = applicantPoints.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x},${p.y}`).join(' ');
  const appArea = `${appLine} L${padX + innerW},${padY + innerH} L${padX},${padY + innerH} Z`;
  const screenedLine = screenedPoints.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x},${p.y}`).join(' ');

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <section className="flex flex-col justify-between gap-5 rounded-3xl bg-gradient-to-br from-brand-900 via-brand-800 to-brand-600 p-6 text-white shadow-card sm:flex-row sm:items-center sm:p-8">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-brand-200">
            {recruiterProfile.company} · Hiring Overview
          </p>
          <h2 className="mt-2 font-display text-2xl font-extrabold sm:text-3xl">
            Good to see you, {recruiterProfile.name.split(' ')[0]}
          </h2>
          <p className="mt-2 max-w-xl text-sm text-brand-100/85">
            Monitor open roles, review AI-assisted screening summaries, evaluate practical project
            submissions, and move top talent to offer.
          </p>
        </div>
        <Link
          to="/recruiter/jobs/create"
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-brand-900 shadow-sm transition-colors hover:bg-brand-50"
        >
          <PlusCircle className="h-4 w-4" />
          Create New Job
        </Link>
      </section>

      {/* KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard
          label="Total Jobs"
          value={totalJobs}
          hint={`${publishedJobs} published`}
          icon={Briefcase}
          to="/recruiter/jobs"
          tone="brand"
        />
        <StatCard
          label="Applicants"
          value={totalApplicants}
          hint="Active pipelines"
          icon={Users}
          to="/recruiter/applicants"
          tone="indigo"
        />
        <StatCard
          label="Shortlisted"
          value={shortlisted}
          hint="Past screening"
          icon={CheckCircle2}
          to="/recruiter/screening"
          tone="emerald"
        />
        <StatCard
          label="Pending Eval"
          value={pendingEval}
          hint="Project ZIPs"
          icon={ClipboardList}
          to="/recruiter/project-evaluation"
          tone="amber"
        />
        <StatCard
          label="Pending Offers"
          value={pendingOffers}
          hint="Awaiting response"
          icon={Gift}
          to="/recruiter/offers"
          tone="indigo"
        />
        <StatCard
          label="Selected"
          value={selectedCandidates}
          hint="Ready for offer"
          icon={Award}
          to="/recruiter/decisions"
          tone="emerald"
        />
      </div>

      {/* Recent applications & upcoming deadlines */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="yg-card flex flex-col p-6">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-bold text-brand-900">Recent applications</h3>
              <p className="text-xs text-brand-900/55">The five newest candidates in your pipeline</p>
            </div>
            <Link to="/recruiter/applicants" className="link shrink-0 text-xs">
              View all
            </Link>
          </div>
          {recentApplications.length === 0 ? (
            <p className="rounded-xl border border-dashed border-brand-200 p-4 text-sm text-brand-900/60">
              No applications yet. New applications will appear here as candidates apply.
            </p>
          ) : (
            <ul className="space-y-3">
              {recentApplications.map((app) => (
                <li
                  key={app.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand-100 p-3.5"
                >
                  <div className="min-w-0">
                    <Link
                      to={`/recruiter/candidates/${app.id}`}
                      className="text-sm font-bold text-brand-900 hover:text-brand-600 hover:underline"
                    >
                      {app.candidateName}
                    </Link>
                    <p className="truncate text-xs text-brand-900/60">
                      {jobTitleById.get(app.jobId) ?? 'Unknown role'} · Applied {formatDate(app.appliedAt)}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2.5">
                    <StatusBadge status={app.stage} />
                    <Link
                      to={`/recruiter/candidates/${app.id}`}
                      className="text-xs font-semibold text-brand-600 hover:underline"
                    >
                      Profile
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="yg-card flex flex-col p-6">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-bold text-brand-900">Upcoming deadlines</h3>
              <p className="text-xs text-brand-900/55">Job closing dates and assessment due dates</p>
            </div>
            <CalendarClock className="h-5 w-5 shrink-0 text-brand-500" aria-hidden="true" />
          </div>
          {deadlines.length === 0 ? (
            <p className="rounded-xl border border-dashed border-brand-200 p-4 text-sm text-brand-900/60">
              Nothing due right now. Published job deadlines and active assessment due dates will show here.
            </p>
          ) : (
            <ul className="space-y-3">
              {deadlines.map((item) => (
                <li
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand-100 p-3.5"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={item.type} />
                      <Link
                        to={item.to}
                        className="truncate text-sm font-bold text-brand-900 hover:text-brand-600 hover:underline"
                      >
                        {item.title}
                      </Link>
                    </div>
                    <p className="mt-1 text-xs text-brand-900/60">
                      {item.context} · {formatDate(item.date)}
                    </p>
                  </div>
                  <span className="shrink-0 text-xs font-semibold text-brand-700">{item.label}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Hiring Analytics Charts */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="yg-card p-6 lg:col-span-7">
          <div className="mb-5 flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-bold text-brand-900">Hiring funnel distribution</h3>
              <p className="text-xs text-brand-900/55">Current candidates by recruitment stage</p>
            </div>
            <Link to="/recruiter/applicants" className="link text-xs">
              View applicants
            </Link>
          </div>

          <div className="flex h-56 items-end justify-between gap-3 border-b border-brand-100 pb-3 pt-4">
            {pipelineData.map((item) => {
              const heightPct = Math.max(12, Math.round((item.count / maxFunnel) * 100));
              return (
                <div key={item.stage} className="group flex flex-1 flex-col items-center gap-2">
                  <span className="text-xs font-bold text-brand-900">{item.count}</span>
                  <div className="flex h-40 w-full max-w-[54px] items-end rounded-t-xl bg-brand-50">
                    <div
                      className="w-full rounded-t-xl bg-gradient-to-t from-brand-700 to-brand-400 transition-all duration-300 group-hover:from-brand-600 group-hover:to-sky-400"
                      style={{ height: `${heightPct}%` }}
                      title={`${item.stage}: ${item.count} candidate(s)`}
                    />
                  </div>
                  <span className="truncate text-[11px] font-medium text-brand-900/65">
                    {item.stage}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        <section className="yg-card p-6 lg:col-span-5">
          <div className="mb-4 flex items-start justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-bold text-brand-900">Application volume (Sample)</h3>
              <p className="text-xs text-brand-900/55">Weekly inflow vs screened profiles</p>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-semibold">
              <span className="inline-flex items-center gap-1 text-brand-700">
                <span className="h-2 w-2 rounded-full bg-brand-600" />
                Applied
              </span>
              <span className="inline-flex items-center gap-1 text-brand-400">
                <span className="h-2 w-2 rounded-full bg-brand-300" />
                Screened
              </span>
            </div>
          </div>

          <svg viewBox={`0 0 ${chartW} ${chartH}`} className="h-52 w-full" role="img" aria-label="Weekly application volume chart">
            <defs>
              <linearGradient id="ygAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#2563EB" stopOpacity="0.28" />
                <stop offset="100%" stopColor="#2563EB" stopOpacity="0.02" />
              </linearGradient>
            </defs>
            {[0, 0.25, 0.5, 0.75, 1].map((t) => {
              const y = padY + innerH * t;
              return (
                <line key={t} x1={padX} x2={padX + innerW} y1={y} y2={y} stroke="#DBEAFE" strokeDasharray="3 3" />
              );
            })}
            <path d={appArea} fill="url(#ygAreaGrad)" />
            <path d={appLine} fill="none" stroke="#2563EB" strokeWidth="2.5" strokeLinejoin="round" />
            <path d={screenedLine} fill="none" stroke="#60A5FA" strokeWidth="2" strokeDasharray="4 3" strokeLinejoin="round" />
            {applicantPoints.map((p) => (
              <g key={p.week}>
                <circle cx={p.x} cy={p.y} r="4" fill="#fff" stroke="#2563EB" strokeWidth="2">
                  <title>{`${p.week}: ${p.applicants} applicants, ${p.screened} screened`}</title>
                </circle>
                <text x={p.x} y={chartH - 2} textAnchor="middle" fontSize="11" fill="#5D7299">
                  {p.week}
                </text>
              </g>
            ))}
          </svg>
        </section>
      </div>

      {/* Recent Activity & Active Jobs */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="yg-card p-6">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-brand-900">Recent hiring decisions</h3>
            <Link to="/recruiter/decisions" className="link text-xs">
              Manage decisions
            </Link>
          </div>
          {decisions.length === 0 ? (
            <p className="rounded-xl border border-dashed border-brand-200 p-4 text-sm text-brand-900/60">
              No decisions recorded yet.
            </p>
          ) : (
            <div className="space-y-3">
              {[...decisions]
                .sort((a, b) => new Date(b.decidedAt).getTime() - new Date(a.decidedAt).getTime())
                .slice(0, 4)
                .map((d) => (
                  <div key={d.id} className="flex items-start justify-between gap-3 rounded-xl border border-brand-100 bg-brand-50/40 p-3.5">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-brand-900">{d.candidateName}</p>
                      <p className="text-xs text-brand-900/60">
                        {d.jobTitle} · {formatDateTime(d.decidedAt)}
                      </p>
                      <p className="mt-1 text-xs text-brand-900/75">{d.reason}</p>
                    </div>
                    <StatusBadge status={d.outcome} />
                  </div>
                ))}
            </div>
          )}
        </section>

        <section className="yg-card p-6">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-brand-900">Active job openings</h3>
            <Link to="/recruiter/jobs" className="link text-xs">
              Manage jobs
            </Link>
          </div>
          {activeJobs.length === 0 ? (
            <p className="rounded-xl border border-dashed border-brand-200 p-4 text-sm text-brand-900/60">
              No active job openings. Create a job to start receiving applications.
            </p>
          ) : (
            <div className="space-y-3">
              {activeJobs.slice(0, 4).map((job) => (
                <div key={job.id} className="flex items-center justify-between gap-3 rounded-xl border border-brand-100 p-3.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-brand-900">{job.title}</p>
                    <p className="text-xs text-brand-900/60">
                      {job.location} · Due {formatDate(job.deadline)}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2.5">
                    <span className="text-xs font-semibold text-brand-700">{job.applicantCount ?? 0} apps</span>
                    <StatusBadge status={job.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
          <Link
            to="/recruiter/applicants"
            className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-brand-600 hover:underline"
          >
            <FileText className="h-3.5 w-3.5" />
            Review all applicants
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </section>
      </div>
    </div>
  );
}
