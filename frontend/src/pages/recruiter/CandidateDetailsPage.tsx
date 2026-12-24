import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Mail, Phone, MapPin, FileText, GraduationCap, Briefcase } from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import { useToast } from '../../context/ToastContext';
import { APPLICATION_STAGES, ApplicationStage } from '../../types';
import { StatusBadge } from '../../components/common/StatusBadge';
import { ProgressBar } from '../../components/ui/ProgressBar';
import { EmptyState } from '../../components/common/EmptyState';
import { formatDate } from '../../utils/format';

export function CandidateDetailsPage() {
  const { id } = useParams();
  const { applications, jobs, updateApplicationStage } = useAppData();
  const { showToast } = useToast();
  const app = applications.find((a) => a.id === id);

  const [note, setNote] = useState(app?.recruiterNote ?? '');
  const [stage, setStage] = useState<ApplicationStage>(app?.stage ?? 'Applied');

  useEffect(() => {
    setNote(app?.recruiterNote ?? '');
    setStage(app?.stage ?? 'Applied');
  }, [app?.id, app?.recruiterNote, app?.stage]);

  if (!app) {
    return (
      <EmptyState
        title="Candidate not found"
        description="Return to Applicants to select a valid candidate record."
        action={<Link to="/recruiter/applicants" className="btn">Back to Applicants</Link>}
      />
    );
  }

  const job = jobs.find((j) => j.id === app.jobId);

  const handleSave = () => {
    updateApplicationStage(app.id, stage, note);
    showToast('Candidate updated', 'success', `${app.candidateName} moved to ${stage}.`);
  };

  return (
    <div className="space-y-6">
      <Link to="/recruiter/applicants" className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 hover:underline">
        <ArrowLeft className="h-4 w-4" />
        Back to applicants
      </Link>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Main Profile Column */}
        <div className="space-y-6 lg:col-span-8">
          <section className="yg-card p-6 sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-brand-100 pb-5">
              <div>
                <h2 className="font-display text-2xl font-extrabold text-brand-900">
                  {app.candidateName}
                </h2>
                <p className="mt-1 text-sm font-medium text-brand-700">
                  Applicant for {job?.title ?? 'Open Role'} · Applied {formatDate(app.appliedAt)}
                </p>
                <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-brand-900/65">
                  <span className="inline-flex items-center gap-1.5"><Mail className="h-3.5 w-3.5" />{app.candidateEmail}</span>
                  <span className="inline-flex items-center gap-1.5"><Phone className="h-3.5 w-3.5" />{app.phone}</span>
                  <span className="inline-flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5" />{app.location}</span>
                </div>
              </div>
              <StatusBadge status={app.stage} />
            </div>

            <div className="mt-6 grid gap-5 sm:grid-cols-2">
              <div>
                <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-brand-900/55">
                  <GraduationCap className="h-4 w-4 text-brand-600" />
                  Education
                </h3>
                <p className="mt-1.5 text-sm font-medium text-brand-900">{app.education}</p>
              </div>
              <div>
                <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-brand-900/55">
                  <Briefcase className="h-4 w-4 text-brand-600" />
                  Experience
                </h3>
                <p className="mt-1.5 text-sm font-medium text-brand-900">{app.experience}</p>
              </div>
            </div>

            <div className="mt-6">
              <h3 className="text-xs font-bold uppercase tracking-wider text-brand-900/55">Skills</h3>
              <div className="mt-2 flex flex-wrap gap-2">
                {app.skills.map((s) => (
                  <span key={s} className="rounded-full bg-brand-100/80 px-3 py-1 text-xs font-semibold text-brand-800">
                    {s}
                  </span>
                ))}
              </div>
            </div>
          </section>

          {/* Resume Preview Card */}
          <section className="yg-card p-6">
            <div className="flex items-center justify-between gap-3 border-b border-brand-100 pb-4">
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-600">
                  <FileText className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="font-display text-base font-bold text-brand-900">Resume Preview (Demo)</h3>
                  <p className="text-xs text-brand-900/60">{app.resumeName}</p>
                </div>
              </div>
              <span className="rounded-full bg-surface-muted px-3 py-1 text-xs font-semibold text-brand-900/70">
                Sample PDF View
              </span>
            </div>
            <div className="mt-4 rounded-xl border border-brand-100 bg-surface-subtle p-5 text-sm leading-relaxed text-brand-900/75">
              <p className="font-bold text-brand-900">{app.candidateName}</p>
              <p className="text-xs text-brand-900/55">{app.location} · {app.candidateEmail}</p>
              <p className="mt-3"><strong>Summary:</strong> {app.screeningSummary}</p>
              <p className="mt-2"><strong>Strengths:</strong> {app.strengths.join('; ')}.</p>
              <p className="mt-2"><strong>Education:</strong> {app.education}</p>
            </div>
          </section>
        </div>

        {/* Right Side: Screening Summary + Stage Control */}
        <div className="space-y-6 lg:col-span-4">
          <section className="yg-card p-6">
            <h3 className="font-display text-base font-bold text-brand-900">AI Screening Snapshot</h3>
            <p className="mt-1 text-xs text-brand-900/55">Decision support only</p>
            <div className="mt-4 space-y-3">
              <ProgressBar label="Overall match" value={app.screeningScore} showValue tone={app.screeningScore >= 85 ? 'emerald' : 'brand'} />
              {app.screeningBreakdown.map((item) => (
                <ProgressBar key={item.criterion} label={item.criterion} value={item.score} showValue />
              ))}
            </div>
          </section>

          <section className="yg-card space-y-4 p-6">
            <h3 className="font-display text-base font-bold text-brand-900">Update Stage &amp; Note</h3>
            <div>
              <label className="mb-1 block text-xs font-semibold text-brand-900/75">Application stage</label>
              <select
                value={stage}
                onChange={(e) => setStage(e.target.value as ApplicationStage)}
                className="input"
              >
                {[...APPLICATION_STAGES, 'Rejected'].map((st) => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-brand-900/75">Recruiter note</label>
              <textarea
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="input resize-none"
                placeholder="Add observations or next steps…"
              />
            </div>
            <button type="button" onClick={handleSave} className="btn w-full">
              Save Update
            </button>
          </section>
        </div>
      </div>
    </div>
  );
}
