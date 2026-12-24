import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Clock } from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import { APPLICATION_STAGES } from '../../types';
import { StatusBadge } from '../../components/common/StatusBadge';
import { EmptyState } from '../../components/common/EmptyState';
import { formatDate, getStageIndex } from '../../utils/format';

export function ApplicationDetailsPage() {
  const { id } = useParams();
  const { applications, jobs, submissions, interviews } = useAppData();
  const app = applications.find((a) => a.id === id);

  if (!app) {
    return (
      <EmptyState
        title="Application not found"
        description="Return to your applications list to select an active application."
        action={<Link to="/candidate/applications" className="btn">My Applications</Link>}
      />
    );
  }

  const job = jobs.find((j) => j.id === app.jobId);
  const sub = submissions.find((s) => s.applicationId === app.id);
  const interview = interviews.find((i) => i.applicationId === app.id);
  const currentIdx = getStageIndex(app.stage, APPLICATION_STAGES);

  return (
    <div className="max-w-4xl space-y-6">
      <Link to="/candidate/applications" className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 hover:underline">
        <ArrowLeft className="h-4 w-4" />
        Back to my applications
      </Link>

      <div className="yg-card p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-brand-100 pb-5">
          <div>
            <h2 className="font-display text-2xl font-extrabold text-brand-900">{job?.title ?? 'Role'}</h2>
            <p className="mt-1 text-sm text-brand-900/65">
              {job?.company} · Applied on {formatDate(app.appliedAt)} · Resume: {app.resumeName}
            </p>
          </div>
          <StatusBadge status={app.stage} />
        </div>

        {/* Status Cards */}
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-brand-100 bg-brand-50/40 p-4">
            <p className="text-xs font-semibold text-brand-900/55">Screening Status</p>
            <div className="mt-2"><StatusBadge status={app.screeningStatus} /></div>
          </div>
          <div className="rounded-xl border border-brand-100 bg-brand-50/40 p-4">
            <p className="text-xs font-semibold text-brand-900/55">Assessment Status</p>
            <div className="mt-2">
              <StatusBadge status={sub ? sub.status : 'Pending'} />
            </div>
          </div>
          <div className="rounded-xl border border-brand-100 bg-brand-50/40 p-4">
            <p className="text-xs font-semibold text-brand-900/55">Interview Status</p>
            <div className="mt-2">
              <StatusBadge status={interview ? interview.status : 'Not Started'} />
            </div>
          </div>
          <div className="rounded-xl border border-brand-100 bg-brand-50/40 p-4">
            <p className="text-xs font-semibold text-brand-900/55">Selection Status</p>
            <div className="mt-2">
              <StatusBadge status={app.stage === 'Selected' || app.stage === 'Rejected' ? app.stage : 'Pending'} />
            </div>
          </div>
        </div>

        {/* Full Stage Timeline */}
        <div className="mt-8">
          <h3 className="mb-4 font-display text-base font-bold text-brand-900">Application Timeline</h3>
          <ol className="space-y-3">
            {APPLICATION_STAGES.map((stage, i) => {
              const done = i < currentIdx;
              const active = i === currentIdx;
              return (
                <li
                  key={stage}
                  className={`flex items-center gap-3 rounded-xl border p-3.5 text-sm ${
                    active
                      ? 'border-brand-400 bg-brand-50 font-semibold text-brand-900'
                      : done
                        ? 'border-emerald-200 bg-emerald-50/40 text-emerald-900'
                        : 'border-brand-100 bg-white text-brand-900/45'
                  }`}
                >
                  {done ? (
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
                  ) : (
                    <Clock className={`h-5 w-5 shrink-0 ${active ? 'text-brand-600' : 'text-brand-200'}`} />
                  )}
                  <span className="flex-1">{stage}</span>
                  {active && <span className="text-xs font-bold uppercase tracking-wider text-brand-600">Current</span>}
                  {done && <span className="text-xs font-semibold text-emerald-700">Completed</span>}
                </li>
              );
            })}
          </ol>
        </div>

        {app.recruiterNote && (
          <div className="mt-5 rounded-xl border border-brand-200 bg-brand-50/60 p-4 text-sm text-brand-900/80">
            <strong className="text-brand-900">Recruiter update:</strong> {app.recruiterNote}
          </div>
        )}

        <div className="mt-6 flex flex-wrap gap-3 border-t border-brand-100 pt-5">
          <Link to="/candidate/screening" className="btn-secondary">AI Resume Screening</Link>
          <Link to="/candidate/assessments" className="btn">Open Assessments</Link>
          <Link to="/candidate/interviews" className="btn-secondary">AI Interview</Link>
          <Link to="/candidate/evaluations" className="btn-secondary">Evaluation Reports</Link>
        </div>
      </div>
    </div>
  );
}
