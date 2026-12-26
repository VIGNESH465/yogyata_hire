import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Calendar,
  Clock,
  CheckCircle2,
  ArrowRight,
  PlayCircle,
  Download,
  FileArchive,
  AlertCircle,
} from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import { PageHeader } from '../../components/common/PageHeader';
import { StatusBadge } from '../../components/common/StatusBadge';
import { DeadlineBadge } from '../../components/common/DeadlineBadge';
import { Modal } from '../../components/common/Modal';
import { EmptyState } from '../../components/common/EmptyState';
import { formatDate } from '../../utils/format';
import { getDeadlineInfo } from '../../utils/dates';
import { getCandidateApplications } from '../../utils/candidate';
import { Assessment } from '../../types';

export function CandidateAssessmentsPage() {
  const { assessments, applications, jobs, submissions, candidateProfile } = useAppData();
  const [activeModal, setActiveModal] = useState<Assessment | null>(null);

  const myApps = getCandidateApplications(applications, candidateProfile);
  const myAppIds = new Set(myApps.map((a) => a.id));
  const mine = assessments.filter((a) => a.assignedCandidateIds.some((id) => myAppIds.has(id)));

  const downloadBrief = (asm: Assessment) => {
    const content = [
      `# ${asm.title}`,
      `Deadline: ${asm.dueDate}`,
      `Estimated Duration: ${asm.durationEstimate}`,
      '',
      '## Overview',
      asm.description,
      '',
      '## Instructions',
      ...asm.instructions.map((i) => `- ${i}`),
      '',
      '## Deliverables',
      ...asm.deliverables.map((d) => `- ${d}`),
      '',
      '## Evaluation Criteria',
      '- Requirements coverage (30%)',
      '- Code quality & modularity (30%)',
      '- Project structure & cleanliness (20%)',
      '- Documentation & setup README (20%)',
    ].join('\n');
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${asm.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-brief.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const getSubmission = (assessmentId: string) =>
    submissions.find((s) => s.assessmentId === assessmentId && myAppIds.has(s.applicationId));

  const modalSubmission = activeModal ? getSubmission(activeModal.id) : undefined;
  const modalBlocked = activeModal
    ? activeModal.status === 'Closed' || getDeadlineInfo(activeModal.dueDate).state === 'Overdue'
    : false;

  return (
    <div>
      <PageHeader
        title="Assessments"
        subtitle="Review practical project briefs, deadlines, and instructions before submitting your solution. Only assessments assigned to your applications are listed."
      />

      {mine.length === 0 ? (
        <EmptyState
          title="No assessments assigned yet"
          description="When a recruiter shortlists your application and assigns a practical assessment, it will appear here with its deadline and instructions."
          action={
            <Link to="/candidate/applications" className="btn">
              Track My Applications
            </Link>
          }
        />
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          {mine.map((asm) => {
            const job = jobs.find((j) => j.id === asm.jobId);
            const sub = getSubmission(asm.id);
            const deadlineInfo = getDeadlineInfo(asm.dueDate);
            const blocked = asm.status === 'Closed' || deadlineInfo.state === 'Overdue';
            return (
              <article key={asm.id} className="yg-card flex flex-col justify-between p-6">
                <div>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-brand-600">
                        {job?.title ?? 'Role'} · {job?.company ?? 'Hiring Team'}
                      </p>
                      <h3 className="mt-1 font-display text-lg font-extrabold text-brand-900">
                        {asm.title}
                      </h3>
                    </div>
                    <StatusBadge
                      status={
                        sub
                          ? sub.status
                          : asm.status === 'Closed'
                            ? 'Closed'
                            : deadlineInfo.state === 'Overdue'
                              ? 'Expired'
                              : asm.status
                      }
                    />
                  </div>

                  <p className="mt-3 text-sm leading-relaxed text-brand-900/70">{asm.description}</p>

                  <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-medium text-brand-900/65">
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-brand-600" />
                      Deadline: {formatDate(asm.dueDate)}
                    </span>
                    <DeadlineBadge date={asm.dueDate} prefix="Due" compact />
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5 text-brand-600" />
                      Est. {asm.durationEstimate}
                    </span>
                  </div>

                  {sub && (
                    <p className="mt-3 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50/50 px-3 py-2 text-xs text-emerald-900">
                      <FileArchive className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>
                        Submitted <strong>{sub.fileName}</strong> on {sub.submittedAt} · {sub.status}
                      </span>
                    </p>
                  )}
                  {!sub && blocked && (
                    <p className="mt-3 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      {deadlineInfo.state === 'Overdue'
                        ? `The deadline passed on ${formatDate(asm.dueDate)}, so this assessment can no longer be submitted.`
                        : 'This assessment is closed and no longer accepts submissions.'}
                    </p>
                  )}

                  <div className="mt-4 border-t border-brand-100 pt-4">
                    <p className="text-xs font-bold uppercase tracking-wider text-brand-900/50">
                      Key instructions
                    </p>
                    <ul className="mt-2 space-y-1.5 text-sm text-brand-900/75">
                      {asm.instructions.slice(0, 3).map((inst) => (
                        <li key={inst} className="flex items-start gap-2">
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
                          <span>{inst}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="mt-6 flex flex-wrap gap-3">
                  <button type="button" onClick={() => setActiveModal(asm)} className="btn">
                    <PlayCircle className="h-4 w-4" />
                    View Brief
                  </button>
                  <Link to="/candidate/submissions" className="btn-secondary">
                    {sub ? 'View Submission' : 'Submit Project ZIP'}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <Modal
        open={Boolean(activeModal)}
        onClose={() => setActiveModal(null)}
        title={activeModal?.title ?? 'Assessment Brief'}
        subtitle={`Deadline: ${activeModal ? formatDate(activeModal.dueDate) : ''} · Estimated ${activeModal?.durationEstimate ?? ''}`}
        size="lg"
      >
        {activeModal && (
          <div className="space-y-5 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <DeadlineBadge date={activeModal.dueDate} prefix="Due" />
              <StatusBadge status={activeModal.status} />
            </div>

            <p className="leading-relaxed text-brand-900/80">{activeModal.description}</p>

            <div>
              <h4 className="font-bold text-brand-900">Full Instructions</h4>
              <ul className="mt-2 list-disc space-y-1.5 pl-5 text-brand-900/75">
                {activeModal.instructions.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>

            <div>
              <h4 className="font-bold text-brand-900">Deliverables</h4>
              <ul className="mt-2 list-disc space-y-1.5 pl-5 text-brand-900/75">
                {activeModal.deliverables.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>

            <div>
              <h4 className="font-bold text-brand-900">Evaluation Criteria</h4>
              <ul className="mt-2 list-disc space-y-1.5 pl-5 text-brand-900/75">
                <li>Requirements coverage &amp; functional accuracy (30%)</li>
                <li>Code quality, typing &amp; error handling (30%)</li>
                <li>Project structure &amp; maintainability (20%)</li>
                <li>README documentation &amp; setup steps (20%)</li>
              </ul>
            </div>

            <div className="rounded-xl border border-brand-100 bg-brand-50/70 p-4 text-xs text-brand-900/75">
              Build your solution locally, exclude heavy folders like <code>node_modules</code> or virtual
              environments, and upload a single <code>.zip</code> archive on the Project Submission screen.
              {modalSubmission
                ? ` You already submitted ${modalSubmission.fileName} on ${modalSubmission.submittedAt}.`
                : ''}
            </div>

            {modalBlocked && !modalSubmission && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                Submissions are closed for this assessment because the deadline has passed or the assessment is
                closed.
              </div>
            )}

            <div className="flex flex-wrap justify-end gap-3 pt-2">
              <button type="button" onClick={() => downloadBrief(activeModal)} className="btn-secondary">
                <Download className="h-4 w-4" />
                Download Brief (.md)
              </button>
              <button type="button" onClick={() => setActiveModal(null)} className="btn-secondary">
                Close
              </button>
              {modalBlocked && !modalSubmission ? (
                <span className="inline-flex cursor-not-allowed items-center rounded-xl bg-slate-100 px-4 py-2.5 text-sm font-semibold text-slate-500">
                  Submission closed
                </span>
              ) : (
                <Link to="/candidate/submissions" onClick={() => setActiveModal(null)} className="btn">
                  {modalSubmission ? 'View Submission' : 'Proceed to Submission'}
                </Link>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
