import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, MapPin, Briefcase, Clock, Calendar, CheckCircle2, Bookmark, BookmarkCheck } from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import { useToast } from '../../context/ToastContext';
import { EmptyState } from '../../components/common/EmptyState';
import { formatDate } from '../../utils/format';

export function JobDetailsPage() {
  const { id } = useParams();
  const { jobs, applications, savedJobIds, toggleSaveJob, candidateProfile } = useAppData();
  const { showToast } = useToast();
  const job = jobs.find((j) => j.id === id);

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
    (a) => a.jobId === job.id && (a.candidateEmail === candidateProfile.email || a.id === 'app-201'),
  );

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
              ) : (
                <Link to={`/candidate/apply/${job.id}`} className="btn">
                  Apply Now
                </Link>
              )}
            </div>
          </div>
        </div>

        <div className="mt-6 space-y-6">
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
