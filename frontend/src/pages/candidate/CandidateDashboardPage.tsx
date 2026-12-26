import { Link } from 'react-router-dom';
import {
  FileText,
  ClipboardList,
  CheckCircle2,
  Gift,
  ArrowRight,
  Calendar,
  MapPin,
  Mic,
  Bell,
  ListTodo,
  AlarmClock,
  Upload,
  UserCheck,
} from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import { StatCard } from '../../components/common/StatCard';
import { StatusBadge } from '../../components/common/StatusBadge';
import { DeadlineBadge } from '../../components/common/DeadlineBadge';
import { EmptyState } from '../../components/common/EmptyState';
import { ApplicationProgress } from '../../components/candidate/ApplicationProgress';
import { calculateProfileCompletion, formatDate } from '../../utils/format';
import { getDeadlineInfo } from '../../utils/dates';
import {
  CandidatePendingTask,
  getApplicationNextStep,
  getCandidateApplications,
  getCandidateDeadlines,
  getCandidatePendingTasks,
  getLatestStageEvent,
} from '../../utils/candidate';

const TASK_ICON: Record<CandidatePendingTask['kind'], typeof ClipboardList> = {
  assessment: ClipboardList,
  offer: Gift,
  onboarding: Upload,
  profile: UserCheck,
};

export function CandidateDashboardPage() {
  const {
    jobs,
    applications,
    assessments,
    submissions,
    evaluations,
    interviews,
    notifications,
    offers,
    onboardingRecords,
    candidateProfile,
  } = useAppData();

  const myApps = getCandidateApplications(applications, candidateProfile);
  const myAppIds = new Set(myApps.map((a) => a.id));
  const myAssessments = assessments.filter(
    (a) => a.status === 'Active' && a.assignedCandidateIds.some((id) => myAppIds.has(id)),
  );
  const pendingAssessments = myAssessments.filter(
    (asm) => !submissions.some((s) => s.assessmentId === asm.id && myAppIds.has(s.applicationId)),
  );
  const upcomingInterviews = interviews.filter(
    (i) => i.status !== 'Completed' && i.candidateName === candidateProfile.name,
  );
  const recentNotices = notifications.filter((n) => n.role === 'candidate').slice(0, 3);

  const openJobs = jobs.filter((j) => j.status === 'Published' && !j.archivedAt);
  const recommendedJobs = openJobs
    .filter((j) => !myApps.some((a) => a.jobId === j.id))
    .slice(0, 3);

  const profilePct = calculateProfileCompletion([
    candidateProfile.name,
    candidateProfile.email,
    candidateProfile.phone,
    candidateProfile.location,
    candidateProfile.headline,
    candidateProfile.education,
    candidateProfile.skills,
    candidateProfile.experience,
    candidateProfile.projects,
    candidateProfile.achievements,
    candidateProfile.resumeName,
  ]);

  const pendingOffers = offers.filter(
    (o) =>
      (o.candidateName === candidateProfile.name || o.applicationId === 'app-201') &&
      o.status === 'Pending',
  ).length;

  const pendingTasks = getCandidatePendingTasks({
    applications,
    assessments,
    submissions,
    offers,
    onboardingRecords,
    profile: candidateProfile,
    profileCompletion: profilePct,
  });

  const upcomingDeadlines = getCandidateDeadlines({
    applications,
    assessments,
    submissions,
    offers,
    jobs,
    onboardingRecords,
    profile: candidateProfile,
  }).slice(0, 5);

  const nextStepContext = { submissions, evaluations, offers, assessments };
  const sortedApps = [...myApps].sort((a, b) => b.appliedAt.localeCompare(a.appliedAt));

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-900 via-brand-800 to-brand-600 p-6 text-white shadow-card sm:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-white/10 blur-2xl"
        />
        <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-xl">
            <p className="text-xs font-bold uppercase tracking-widest text-brand-200">
              Candidate Workspace
            </p>
            <h2 className="mt-2 font-display text-2xl font-extrabold sm:text-3xl">
              Welcome back, {candidateProfile.name.split(' ')[0]}
            </h2>
            <p className="mt-2 text-sm text-brand-100/85">
              Track your application progress, clear pending tasks, and stay ahead of upcoming deadlines.
            </p>
            <div className="mt-5 max-w-sm">
              <div className="mb-1.5 flex justify-between text-xs font-semibold text-brand-100">
                <span>Profile completion</span>
                <span>{profilePct}%</span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/20">
                <div
                  className="h-full rounded-full bg-brand-200 transition-all duration-300"
                  style={{ width: `${profilePct}%` }}
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              to="/candidate/jobs"
              className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-bold text-brand-900 transition-colors hover:bg-brand-50"
            >
              Browse Jobs
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/candidate/profile"
              className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-white/20"
            >
              Update Profile
            </Link>
          </div>
        </div>
      </section>

      {/* Stats Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="My Applications"
          value={myApps.length}
          hint="Active tracked roles"
          icon={FileText}
          to="/candidate/applications"
          tone="brand"
        />
        <StatCard
          label="Active Assessments"
          value={pendingAssessments.length}
          hint={
            pendingAssessments.length
              ? 'Awaiting your submission'
              : myAssessments.length
                ? 'Submitted — see submission history'
                : 'Check deadlines closely'
          }
          icon={ClipboardList}
          to={pendingAssessments.length ? '/candidate/submissions' : '/candidate/assessments'}
          tone="indigo"
        />
        <StatCard
          label="Pending Tasks"
          value={pendingTasks.length}
          hint={pendingTasks.length ? 'Needs your attention' : 'All caught up'}
          icon={ListTodo}
          tone="amber"
        />
        <StatCard
          label="Pending Offers"
          value={pendingOffers}
          hint="Review offer details"
          icon={Gift}
          to="/candidate/offers"
          tone="emerald"
        />
      </div>

      {/* Pending Tasks + Upcoming Deadlines */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section id="pending-tasks" className="yg-card p-6 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-lg font-bold text-brand-900">Pending tasks</h3>
              <p className="mt-0.5 text-xs text-brand-900/60">
                {pendingTasks.length === 0
                  ? 'Nothing needs your attention right now.'
                  : `${pendingTasks.length} action${pendingTasks.length === 1 ? '' : 's'} waiting for you.`}
              </p>
            </div>
            {pendingTasks.length > 0 && (
              <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-bold text-amber-800">
                {pendingTasks.length}
              </span>
            )}
          </div>

          {pendingTasks.length === 0 ? (
            <div className="rounded-xl border border-dashed border-emerald-200 bg-emerald-50/50 p-5 text-center text-sm text-emerald-800">
              <CheckCircle2 className="mx-auto mb-2 h-6 w-6 text-emerald-600" />
              You&apos;re all caught up. New tasks will appear here when action is needed.
            </div>
          ) : (
            <ul className="space-y-2.5">
              {pendingTasks.slice(0, 6).map((task) => {
                const Icon = TASK_ICON[task.kind];
                return (
                  <li key={task.id}>
                    <div
                      className={`flex flex-col justify-between gap-3 rounded-xl border p-3.5 sm:flex-row sm:items-center ${
                        task.urgent
                          ? 'border-amber-200 bg-amber-50/50'
                          : 'border-brand-100 bg-brand-50/30'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <span
                          className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg ${
                            task.urgent ? 'bg-amber-100 text-amber-700' : 'bg-brand-100 text-brand-700'
                          }`}
                        >
                          <Icon className="h-4 w-4" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-brand-900">{task.title}</p>
                          <p className="mt-0.5 text-xs text-brand-900/65">{task.description}</p>
                        </div>
                      </div>
                      <Link
                        to={task.to}
                        className="inline-flex shrink-0 items-center gap-1 self-start text-xs font-bold text-brand-700 hover:underline sm:self-center"
                      >
                        {task.cta}
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </li>
                );
              })}
              {pendingTasks.length > 6 && (
                <li className="pt-1 text-xs text-brand-900/55">
                  +{pendingTasks.length - 6} more task{pendingTasks.length - 6 === 1 ? '' : 's'} across your
                  applications and onboarding.
                </li>
              )}
            </ul>
          )}
        </section>

        <section className="yg-card p-6 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h3 className="flex items-center gap-2 font-display text-lg font-bold text-brand-900">
                <AlarmClock className="h-4 w-4 text-brand-600" />
                Upcoming deadlines
              </h3>
              <p className="mt-0.5 text-xs text-brand-900/60">
                Assessments, offer responses, application windows, and your joining date.
              </p>
            </div>
          </div>

          {upcomingDeadlines.length === 0 ? (
            <EmptyState
              icon={Calendar}
              title="No upcoming deadlines"
              description="Deadlines for assessments and offers will appear here as soon as they are scheduled."
            />
          ) : (
            <ul className="space-y-2.5">
              {upcomingDeadlines.map((deadline) => (
                <li key={deadline.id}>
                  <Link
                    to={deadline.to}
                    className="flex flex-col justify-between gap-2 rounded-xl border border-brand-100 p-3.5 transition-colors hover:border-brand-300 hover:bg-brand-50/40 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-brand-700">
                          {deadline.kind}
                        </span>
                        <p className="text-sm font-semibold text-brand-900">{deadline.title}</p>
                      </div>
                      <p className="mt-1 text-xs text-brand-900/60">{deadline.subtitle}</p>
                    </div>
                    <DeadlineBadge
                      date={deadline.date}
                      showDate
                      prefix="Due"
                      className="shrink-0"
                    />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Main Content Grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Recent Applications with progress */}
        <section className="yg-card p-6 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h3 className="font-display text-lg font-bold text-brand-900">Your application progress</h3>
            <Link to="/candidate/applications" className="link text-xs">
              View all
            </Link>
          </div>

          {sortedApps.length === 0 ? (
            <EmptyState
              icon={FileText}
              title="No applications yet"
              description="Browse open roles and apply to start tracking your progress here."
              action={
                <Link to="/candidate/jobs" className="btn">
                  Browse Jobs
                </Link>
              }
            />
          ) : (
            <div className="space-y-3">
              {sortedApps.slice(0, 3).map((app) => {
                const job = jobs.find((j) => j.id === app.jobId);
                const latest = getLatestStageEvent(app);
                const nextStep = getApplicationNextStep(app, nextStepContext);
                return (
                  <article
                    key={app.id}
                    className="rounded-xl border border-brand-100 bg-brand-50/30 p-4"
                  >
                    <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-start">
                      <div>
                        <Link
                          to={`/candidate/applications/${app.id}`}
                          className="font-semibold text-brand-900 hover:text-brand-700 hover:underline"
                        >
                          {job?.title ?? 'Open Role'}
                        </Link>
                        <p className="text-xs text-brand-900/60">
                          {job?.company ?? 'Organization'} · Applied {formatDate(app.appliedAt)}
                        </p>
                      </div>
                      <StatusBadge status={app.stage} />
                    </div>
                    {latest?.note && (
                      <p className="mt-2 rounded-lg bg-white px-3 py-1.5 text-xs text-brand-900/70">
                        <strong className="text-brand-900">Latest update:</strong> {latest.note}
                      </p>
                    )}
                    <div className="mt-4">
                      <ApplicationProgress app={app} nextStep={nextStep} compact />
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Upcoming Assessments & Interviews + Notifications */}
        <section className="yg-card p-6 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h3 className="font-display text-lg font-bold text-brand-900">
              Assessments &amp; interviews
            </h3>
            <Link to="/candidate/assessments" className="link text-xs">
              Open hub
            </Link>
          </div>
          <div className="space-y-3">
            {myAssessments.length === 0 && upcomingInterviews.length === 0 && (
              <p className="rounded-xl border border-dashed border-brand-200 p-4 text-center text-xs text-brand-900/55">
                No active assessments or interviews assigned yet.
              </p>
            )}
            {myAssessments.slice(0, 2).map((asm) => {
              const job = jobs.find((j) => j.id === asm.jobId);
              const sub = submissions.find(
                (s) => s.assessmentId === asm.id && myAppIds.has(s.applicationId),
              );
              const deadlineInfo = getDeadlineInfo(asm.dueDate);
              const blocked = !sub && (asm.status === 'Closed' || deadlineInfo.state === 'Overdue');
              return (
                <div key={asm.id} className="rounded-xl border border-brand-100 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-bold text-brand-900">{asm.title}</p>
                    <StatusBadge status={sub ? sub.status : asm.status} />
                  </div>
                  <p className="mt-1 text-xs text-brand-900/60">{job?.company ?? 'Hiring Team'}</p>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-brand-900/65">
                    <DeadlineBadge date={asm.dueDate} prefix="Due" />
                    {blocked ? (
                      <span className="font-medium text-rose-600">Submissions closed</span>
                    ) : (
                      <Link
                        to={sub ? '/candidate/submissions' : '/candidate/assessments'}
                        className="font-semibold text-brand-600 hover:underline"
                      >
                        {sub ? 'View submission →' : 'Start & submit →'}
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
            {upcomingInterviews.slice(0, 1).map((iv) => (
              <div key={iv.id} className="rounded-xl border border-sky-200 bg-sky-50/40 p-4">
                <div className="flex items-start justify-between gap-2">
                  <p className="flex items-center gap-1.5 text-sm font-bold text-brand-900">
                    <Mic className="h-4 w-4 text-sky-600" />
                    AI Interview · {iv.jobTitle}
                  </p>
                  <StatusBadge status={iv.status} />
                </div>
                <div className="mt-2.5 flex items-center justify-between text-xs text-brand-900/65">
                  <span>
                    {formatDate(iv.scheduledDate)} · {iv.durationMinutes} min
                  </span>
                  <Link
                    to="/candidate/interviews"
                    className="font-semibold text-brand-600 hover:underline"
                  >
                    Prepare →
                  </Link>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-5 border-t border-brand-100 pt-4">
            <div className="mb-2.5 flex items-center justify-between">
              <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-brand-900/55">
                <Bell className="h-3.5 w-3.5 text-brand-600" />
                Recent notifications
              </p>
              <Link to="/candidate/notifications" className="link text-xs">
                View all
              </Link>
            </div>
            <ul className="space-y-2">
              {recentNotices.map((n) => (
                <li key={n.id} className="rounded-lg bg-brand-50/60 px-3 py-2 text-xs">
                  <Link
                    to={n.to}
                    className="font-semibold text-brand-900 hover:text-brand-700 hover:underline"
                  >
                    {n.title}
                  </Link>
                  <span className="ml-2 text-brand-900/45">{n.createdAt}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>

      {/* Recommended Jobs */}
      <section>
        <div className="mb-4 flex items-center justify-between">
          <h3 className="font-display text-lg font-bold text-brand-900">Recommended jobs</h3>
          <Link to="/candidate/jobs" className="link text-xs">
            Explore all openings
          </Link>
        </div>
        {recommendedJobs.length === 0 ? (
          <EmptyState
            icon={MapPin}
            title="No new recommendations right now"
            description="You have applied to all currently open roles. Check back soon for new openings."
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-3">
            {recommendedJobs.map((job) => (
              <article key={job.id} className="yg-card-hover flex flex-col justify-between p-5">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-[11px] font-semibold text-brand-700">
                      {job.type}
                    </span>
                    <span className="text-xs font-medium text-brand-900/55">{job.experience}</span>
                  </div>
                  <h4 className="mt-3 font-display text-base font-bold text-brand-900">{job.title}</h4>
                  <p className="mt-0.5 flex items-center gap-1 text-xs text-brand-900/60">
                    <MapPin className="h-3.5 w-3.5" />
                    {job.company} · {job.location}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {job.skills.slice(0, 3).map((s) => (
                      <span
                        key={s}
                        className="rounded-md bg-surface-muted px-2 py-0.5 text-[11px] font-medium text-brand-900/80"
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                  <div className="mt-3">
                    <DeadlineBadge date={job.deadline} prefix="Apply by" compact />
                  </div>
                </div>
                <Link
                  to={`/candidate/jobs/${job.id}`}
                  className="btn-secondary mt-5 w-full py-2 text-xs"
                >
                  View Details
                </Link>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
