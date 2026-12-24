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
} from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import { StatCard } from '../../components/common/StatCard';
import { StatusBadge } from '../../components/common/StatusBadge';
import { ProgressBar } from '../../components/ui/ProgressBar';
import { calculateProfileCompletion, formatDate } from '../../utils/format';

export function CandidateDashboardPage() {
  const { jobs, applications, assessments, interviews, notifications, offers, candidateProfile } = useAppData();
  const upcomingInterviews = interviews.filter((i) => i.status !== 'Completed');
  const recentNotices = notifications.filter((n) => n.role === 'candidate').slice(0, 3);

  const myApps = applications.filter((a) => a.candidateEmail === candidateProfile.email || a.id === 'app-201');
  const openJobs = jobs.filter((j) => j.status === 'Published');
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
    candidateProfile.resumeName,
  ]);

  const pendingOffers = offers.filter((o) => o.status === 'Pending').length;
  const stageCounts = myApps.reduce<Record<string, number>>((acc, app) => {
    acc[app.stage] = (acc[app.stage] ?? 0) + 1;
    return acc;
  }, {});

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
              Track your applications, complete upcoming project assessments, and keep your profile ready for hiring teams.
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
          value={assessments.filter((a) => a.status === 'Active').length}
          hint="Check deadlines closely"
          icon={ClipboardList}
          to="/candidate/assessments"
          tone="indigo"
        />
        <StatCard
          label="Profile Score"
          value={`${profilePct}%`}
          hint="Complete to stand out"
          icon={CheckCircle2}
          to="/candidate/profile"
          tone="emerald"
        />
        <StatCard
          label="Pending Offers"
          value={pendingOffers}
          hint="Review offer details"
          icon={Gift}
          to="/candidate/offers"
          tone="amber"
        />
      </div>

      {/* Main Content Grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Recent Applications */}
        <section className="yg-card p-6 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h3 className="font-display text-lg font-bold text-brand-900">Recent applications</h3>
            <Link to="/candidate/applications" className="link text-xs">
              View all
            </Link>
          </div>

          <div className="space-y-3">
            {myApps.map((app) => {
              const job = jobs.find((j) => j.id === app.jobId);
              return (
                <Link
                  key={app.id}
                  to={`/candidate/applications/${app.id}`}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-brand-100 bg-brand-50/40 p-4 transition-all hover:border-brand-300 hover:bg-white sm:flex-row sm:items-center"
                >
                  <div>
                    <p className="font-semibold text-brand-900">{job?.title ?? 'Open Role'}</p>
                    <p className="text-xs text-brand-900/60">
                      {job?.company ?? 'Organization'} · Applied {formatDate(app.appliedAt)}
                    </p>
                  </div>
                  <StatusBadge status={app.stage} />
                </Link>
              );
            })}
          </div>

          <div className="mt-6 border-t border-brand-100 pt-5">
            <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-brand-900/55">
              Application status overview
            </h4>
            <div className="space-y-2.5">
              {Object.entries(stageCounts).map(([stage, count]) => (
                <ProgressBar
                  key={stage}
                  label={`${stage} (${count})`}
                  value={count}
                  max={Math.max(1, myApps.length)}
                  showValue
                />
              ))}
            </div>
          </div>
        </section>

        {/* Upcoming Assessments & Interviews */}
        <section className="yg-card p-6 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h3 className="font-display text-lg font-bold text-brand-900">Upcoming assessments &amp; interviews</h3>
            <Link to="/candidate/assessments" className="link text-xs">
              Open hub
            </Link>
          </div>
          <div className="space-y-3">
            {assessments.slice(0, 2).map((asm) => {
              const job = jobs.find((j) => j.id === asm.jobId);
              return (
                <div key={asm.id} className="rounded-xl border border-brand-100 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-bold text-brand-900">{asm.title}</p>
                    <StatusBadge status={asm.status} />
                  </div>
                  <p className="mt-1 text-xs text-brand-900/60">{job?.company ?? 'Hiring Team'}</p>
                  <div className="mt-3 flex items-center justify-between text-xs text-brand-900/65">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5 text-brand-600" />
                      Due {formatDate(asm.dueDate)}
                    </span>
                    <Link to="/candidate/submissions" className="font-semibold text-brand-600 hover:underline">
                      Submit →
                    </Link>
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
                  <span>{formatDate(iv.scheduledDate)} · {iv.durationMinutes} min</span>
                  <Link to="/candidate/interviews" className="font-semibold text-brand-600 hover:underline">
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
              <Link to="/candidate/notifications" className="link text-xs">View all</Link>
            </div>
            <ul className="space-y-2">
              {recentNotices.map((n) => (
                <li key={n.id} className="rounded-lg bg-brand-50/60 px-3 py-2 text-xs">
                  <Link to={n.to} className="font-semibold text-brand-900 hover:text-brand-700 hover:underline">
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
                    <span key={s} className="rounded-md bg-surface-muted px-2 py-0.5 text-[11px] font-medium text-brand-900/80">
                      {s}
                    </span>
                  ))}
                </div>
              </div>
              <Link to={`/candidate/jobs/${job.id}`} className="btn-secondary mt-5 w-full py-2 text-xs">
                View Details
              </Link>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
