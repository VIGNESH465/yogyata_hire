import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  MapPin,
  Briefcase,
  Clock,
  Calendar,
  CheckCircle2,
  Bookmark,
  BookmarkCheck,
  AlertCircle,
  GraduationCap,
} from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import { useToast } from '../../context/ToastContext';
import { EmptyState } from '../../components/common/EmptyState';
import { DeadlineBadge } from '../../components/common/DeadlineBadge';
import { compareSkills } from '../../utils/screening';
import { getDeadlineInfo } from '../../utils/dates';
import { formatDate } from '../../utils/format';

export function JobDetailsPage() {
  const { id } = useParams();
  const { jobs, applications, savedJobIds, toggleSaveJob, candidateProfile } = useAppData();
  const { showToast } = useToast();
  const job = jobs.find((j) => j.id === id && !j.archivedAt);

  if (!job) {
    return (
      <EmptyState
        title="Job not found"
        description="This position may have been removed or the link is outdated."
        action={
          <Link to="/candidate/jobs" className="btn">
            Back to Browse Jobs
          </Link>
        }
      />
    );
  }

  const existingApp = applications.find(
    (a) =>
      a.jobId === job.id &&
      a.stage !== 'Withdrawn' &&
      (a.candidateEmail === candidateProfile.email || a.id === 'app-201'),
  );
  const { matched, missing } = compareSkills(job.skills, candidateProfile.skills);
  const deadlineInfo = getDeadlineInfo(job.deadline);
  const deadlinePassed = deadlineInfo.state === 'Overdue';
  const accepting = job.status === 'Published' && !deadlinePassed;

  return (
    <div className="max-w-4xl space-y-6">
      <Link to="/candidate/jobs" className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 hover:underline">
        <ArrowLeft className="h-4 w-4" />
        Back to jobs
      </Link>

      <article className="yg-card p-6 sm:p-8">
        <div className="flex flex-col gap-4 border-b border-brand-100 pb-6 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <span className="inline-flex rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700">
              {job.category}
            </span>
            <h2 className="mt-3 font-display text-2xl font-extrabold text-brand-900 sm:text-3xl">
              {job.title}
            </h2>
            <p className="mt-1 text-base font-medium text-brand-900/70">{job.company} · {job.department}</p>

            <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-brand-900/65">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-brand-600" />
                {job.location} ({job.workMode})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Briefcase className="h-4 w-4 text-brand-600" />
                {job.type}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-4 w-4 text-brand-600" />
                {job.experience}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-4 w-4 text-brand-600" />
                Apply by {formatDate(job.deadline)}
              </span>
            </div>
            <div className="mt-3">
              <DeadlineBadge date={job.deadline} prefix="Apply by" />
            </div>
          </div>

          <div className="shrink-0 sm:text-right">
            <p className="text-xs font-semibold uppercase tracking-wider text-brand-900/50">Compensation</p>
            <p className="mt-1 text-base font-bold text-brand-900">{job.salaryRange}</p>
            <div className="mt-4 flex flex-wrap gap-2 sm:justify-end">
              <button
                type="button"
                onClick={() => {
                  toggleSaveJob(job.id);
                  showToast(savedJobIds.includes(job.id) ? 'Bookmark removed' : 'Job saved', 'info', job.title);
                }}
                className="btn-secondary px-3.5 py-2.5 text-xs"
              >
                {savedJobIds.includes(job.id) ? <BookmarkCheck className="h-4 w-4 text-brand-600" /> : <Bookmark className="h-4 w-4" />}
                {savedJobIds.includes(job.id) ? 'Saved' : 'Save'}
              </button>
              {existingApp ? (
                <Link to={`/candidate/applications/${existingApp.id}`} className="btn-secondary">
                  View Application
                </Link>
              ) : accepting ? (
                <Link to={`/candidate/apply/${job.id}`} className="btn">
                  Apply Now
                </Link>
              ) : (
                <span className="inline-flex cursor-not-allowed items-center rounded-xl border border-slate-200 bg-slate-100 px-4 py-2.5 text-sm font-semibold text-slate-500">
                  {deadlinePassed ? 'Deadline passed' : 'Applications closed'}
                </span>
              )}
            </div>
            {!existingApp && !accepting && (
              <p className="mt-2 max-w-xs text-xs text-brand-900/55 sm:ml-auto">
                {deadlinePassed
                  ? `The application deadline was ${formatDate(job.deadline)}.`
                  : 'This role is not accepting new applications right now.'}
              </p>
            )}
          </div>
        </div>

        <div className="mt-6 space-y-6">
          <section className="rounded-2xl border border-brand-200 bg-brand-50/50 p-5">
            <h3 className="font-display text-base font-bold text-brand-900">Eligibility &amp; requirements</h3>
            <div className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
              <div className="flex items-start gap-2.5 text-brand-900/75">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-brand-900/50">Experience</p>
                  <p className="font-medium text-brand-900">{job.experience}</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5 text-brand-900/75">
                <GraduationCap className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-brand-900/50">Education</p>
                  <p className="font-medium text-brand-900">
                    {job.requirements.find((r) => /B\.|B\.Tech|B\.E|degree|graduat|education/i.test(r)) ??
                      'See full requirements below'}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-2.5 text-brand-900/75">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-brand-900/50">Location &amp; work mode</p>
                  <p className="font-medium text-brand-900">
                    {job.location} · {job.workMode}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-2.5 text-brand-900/75">
                <Briefcase className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-brand-900/50">Employment type</p>
                  <p className="font-medium text-brand-900">{job.type}</p>
                </div>
              </div>
            </div>

            <div className="mt-4 rounded-xl border border-brand-100 bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-bold text-brand-900">
                  Skill match against your profile
                </p>
                <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-bold text-brand-700">
                  You meet {matched.length} of {job.skills.length} required skills
                </span>
              </div>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <div>
                  <p className="mb-1.5 text-xs font-semibold text-emerald-800">Skills you have</p>
                  {matched.length === 0 ? (
                    <p className="text-xs text-brand-900/55">None of the required skills are listed on your profile yet.</p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {matched.map((skill) => (
                        <span
                          key={skill}
                          className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800"
                        >
                          <CheckCircle2 className="h-3 w-3" />
                          {skill}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <div>
                  <p className="mb-1.5 text-xs font-semibold text-amber-800">Skills to add or highlight</p>
                  {missing.length === 0 ? (
                    <p className="text-xs font-medium text-emerald-800">You cover every required skill listed.</p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {missing.map((skill) => (
                        <span
                          key={skill}
                          className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800"
                        >
                          <AlertCircle className="h-3 w-3" />
                          {skill}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
              <p className="mt-3 text-xs text-brand-900/55">
                Skill match is based on the skills listed on your{' '}
                <Link to="/candidate/profile" className="font-semibold text-brand-700 hover:underline">
                  candidate profile
                </Link>
                . You can still apply if you have relevant experience not listed.
              </p>
            </div>
          </section>

          <section>
            <h3 className="font-display text-base font-bold text-brand-900">Job Description</h3>
            <p className="mt-2 text-sm leading-relaxed text-brand-900/75">{job.description}</p>
          </section>

          <section>
            <h3 className="font-display text-base font-bold text-brand-900">Required Skills</h3>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {job.skills.map((skill) => (
                <span key={skill} className="rounded-full bg-brand-100/80 px-3 py-1 text-xs font-semibold text-brand-800">
                  {skill}
                </span>
              ))}
            </div>
          </section>

          <section>
            <h3 className="font-display text-base font-bold text-brand-900">Responsibilities</h3>
            <ul className="mt-2.5 space-y-2 text-sm text-brand-900/75">
              {job.responsibilities.map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </section>

          <section>
            <h3 className="font-display text-base font-bold text-brand-900">Requirements</h3>
            <ul className="mt-2.5 space-y-2 text-sm text-brand-900/75">
              {job.requirements.map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </article>
    </div>
  );
}
