import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  FileArchive,
  Clock,
  AlertCircle,
  ArrowRight,
  ClipboardList,
  ListChecks,
} from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import { useToast } from '../../context/ToastContext';
import { PageHeader } from '../../components/common/PageHeader';
import { FileUpload } from '../../components/common/FileUpload';
import { StatusBadge } from '../../components/common/StatusBadge';
import { DeadlineBadge } from '../../components/common/DeadlineBadge';
import { formatDate } from '../../utils/format';
import { getDeadlineInfo } from '../../utils/dates';
import { getCandidateApplications } from '../../utils/candidate';
import { ProjectSubmission } from '../../types';

export function ProjectSubmissionPage() {
  const {
    assessments,
    applications,
    submissions,
    evaluations,
    candidateProfile,
    submitProject,
  } = useAppData();
  const { showToast } = useToast();

  const myApps = getCandidateApplications(applications, candidateProfile);
  const myAppIds = new Set(myApps.map((a) => a.id));
  const relevantAssessments = assessments.filter((a) =>
    a.assignedCandidateIds.some((id) => myAppIds.has(id)),
  );
  const availableAssessments = relevantAssessments.length > 0 ? relevantAssessments : assessments;
  const defaultAssessment = availableAssessments[0];

  const [selectedAssessmentId, setSelectedAssessmentId] = useState(defaultAssessment?.id ?? '');
  const [notes, setNotes] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState('');
  const [confirmation, setConfirmation] = useState<ProjectSubmission | null>(null);

  const activeAssessment = availableAssessments.find((a) => a.id === selectedAssessmentId);
  const matchingApp =
    myApps.find((a) => a.jobId === activeAssessment?.jobId) ?? myApps[0] ?? applications[0];
  const existingSubmission = submissions.find(
    (s) => s.assessmentId === activeAssessment?.id && s.applicationId === matchingApp?.id,
  );
  const history = submissions.filter((s) => myAppIds.has(s.applicationId));

  const deadlineInfo = getDeadlineInfo(activeAssessment?.dueDate);
  const deadlinePassed = deadlineInfo.state === 'Overdue';
  const isClosed = activeAssessment?.status === 'Closed';
  const blocked = deadlinePassed || isClosed;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!activeAssessment || !matchingApp) return;
    if (blocked) {
      setError(
        deadlinePassed
          ? 'The deadline for this assessment has passed, so submissions are closed.'
          : 'This assessment is closed and no longer accepts submissions.',
      );
      return;
    }
    if (!file) {
      setError('Select your project ZIP archive before submitting.');
      return;
    }
    setError('');
    const submitted = submitProject({
      assessmentId: activeAssessment.id,
      applicationId: matchingApp.id,
      candidateName: candidateProfile.name,
      fileName: file.name,
      fileSizeKb: Math.max(1, Math.round(file.size / 1024)),
      notes: notes.trim() || 'Submitted via candidate portal.',
    });
    setFile(null);
    setNotes('');
    setConfirmation(submitted);
    showToast(
      existingSubmission ? 'Project archive replaced' : 'Project submitted',
      'success',
      `${submitted.fileName} uploaded (demo).`,
    );
  };

  return (
    <div>
      <PageHeader
        title="Project Submission"
        subtitle="Upload your completed assignment as a single ZIP archive, track deadlines, and review past submissions."
      />

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Upload Form */}
        <section className="yg-card p-6 lg:col-span-7">
          <h3 className="font-display text-lg font-bold text-brand-900">Submit assignment archive</h3>

          {confirmation && (
            <div
              role="status"
              className="mt-4 space-y-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900"
            >
              <div className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                <div>
                  <p className="font-bold">Submission confirmed (Demo)</p>
                  <p className="mt-0.5 text-xs">
                    Your archive is listed in Submission History and queued for the recruiter&apos;s
                    project evaluation. You will be notified when the evaluation report is ready.
                  </p>
                </div>
              </div>
              <dl className="grid gap-2 rounded-lg bg-white/70 p-3 text-xs sm:grid-cols-2">
                <div>
                  <dt className="font-semibold text-emerald-900/60">Assessment</dt>
                  <dd className="font-semibold text-emerald-950">
                    {assessments.find((a) => a.id === confirmation.assessmentId)?.title ??
                      'Assessment'}
                  </dd>
                </div>
                <div>
                  <dt className="font-semibold text-emerald-900/60">File</dt>
                  <dd className="break-words font-semibold text-emerald-950">
                    {confirmation.fileName} ({confirmation.fileSizeKb} KB)
                  </dd>
                </div>
                <div>
                  <dt className="font-semibold text-emerald-900/60">Submitted</dt>
                  <dd className="font-semibold text-emerald-950">{confirmation.submittedAt}</dd>
                </div>
                <div>
                  <dt className="font-semibold text-emerald-900/60">Status</dt>
                  <dd className="mt-1">
                    <StatusBadge status={confirmation.status} />
                  </dd>
                </div>
              </dl>
              <div className="flex flex-wrap items-center gap-3 pl-8 text-xs font-semibold">
                <Link to="/candidate/evaluations" className="text-emerald-800 underline">
                  Track evaluation report
                </Link>
                <Link to="/candidate/applications" className="text-emerald-800 underline">
                  View application progress
                </Link>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-5">
            {availableAssessments.length === 0 ? (
              <p className="rounded-xl border border-dashed border-brand-200 p-4 text-sm text-brand-900/60">
                No assessments are available yet. Your recruiter will notify you when a project
                assessment is assigned.
              </p>
            ) : (
              <div>
                <label
                  htmlFor="sub-assessment"
                  className="mb-1.5 block text-sm font-semibold text-brand-900"
                >
                  Select assessment
                </label>
                <select
                  id="sub-assessment"
                  value={selectedAssessmentId}
                  onChange={(e) => {
                    setSelectedAssessmentId(e.target.value);
                    setConfirmation(null);
                    setError('');
                    setFile(null);
                    setNotes('');
                  }}
                  className="input"
                >
                  {availableAssessments.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.title} (Due {formatDate(a.dueDate)})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {activeAssessment && (
              <>
                <div className="flex flex-col gap-3 rounded-xl border border-brand-100 bg-brand-50/50 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-brand-900/55">
                      Deadline tracking
                    </p>
                    <p className="mt-1 text-sm font-semibold text-brand-900">
                      {activeAssessment.title}
                    </p>
                    <p className="mt-0.5 text-xs text-brand-900/60">
                      Due {formatDate(activeAssessment.dueDate)} · Estimated{' '}
                      {activeAssessment.durationEstimate} · Status: {activeAssessment.status}
                    </p>
                  </div>
                  <DeadlineBadge date={activeAssessment.dueDate} prefix="Due" className="shrink-0" />
                </div>

                {blocked && (
                  <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <div>
                      <p className="font-semibold">
                        {deadlinePassed ? 'Submission deadline passed' : 'Assessment closed'}
                      </p>
                      <p className="mt-0.5 text-xs">
                        {deadlinePassed
                          ? `The deadline was ${formatDate(activeAssessment.dueDate)}. This assessment can no longer be submitted; contact your recruiter if you need an extension.`
                          : 'This assessment is closed and no longer accepts new or replaced submissions.'}
                      </p>
                    </div>
                  </div>
                )}

                {existingSubmission && !blocked && (
                  <div className="flex items-start gap-2.5 rounded-xl border border-brand-200 bg-brand-50/60 p-3.5 text-xs text-brand-900/75">
                    <ListChecks className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
                    <p>
                      You already submitted <strong>{existingSubmission.fileName}</strong> on{' '}
                      {existingSubmission.submittedAt}. You can upload a replacement ZIP before the
                      deadline.
                    </p>
                  </div>
                )}

                <div className="rounded-xl border border-brand-100 p-4 text-xs text-brand-900/75">
                  <p className="flex items-center gap-1.5 font-bold text-brand-900">
                    <ClipboardList className="h-4 w-4 text-brand-600" />
                    Submission checklist
                  </p>
                  <ul className="mt-2 list-disc space-y-1 pl-5">
                    {activeAssessment.deliverables.map((d) => (
                      <li key={d}>{d}</li>
                    ))}
                  </ul>
                  <p className="mt-3 font-semibold text-brand-900">Instructions</p>
                  <ul className="mt-1 list-disc space-y-1 pl-5">
                    {activeAssessment.instructions.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
              </>
            )}

            <FileUpload
              label="Project ZIP file"
              accept=".zip"
              maxSizeMb={20}
              helperText="Single .zip archive excluding node_modules, venv, or build folders · Max 20 MB"
              selectedFile={file}
              onSelect={(f) => {
                setFile(f);
                if (f) setError('');
              }}
              error={error}
            />

            <div>
              <label htmlFor="sub-notes" className="mb-1.5 block text-sm font-semibold text-brand-900">
                Notes for reviewer (optional)
              </label>
              <textarea
                id="sub-notes"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="input resize-none"
                placeholder="Mention frameworks used, setup notes, or trade-offs…"
              />
            </div>

            <button
              type="submit"
              disabled={!activeAssessment || !matchingApp || blocked}
              className="btn disabled:cursor-not-allowed disabled:opacity-50"
            >
              {existingSubmission ? 'Replace Project ZIP' : 'Submit Project ZIP'}
            </button>
            {!activeAssessment && (
              <p className="text-xs text-brand-900/55">Select an assessment to continue.</p>
            )}
          </form>
        </section>

        {/* History */}
        <section className="yg-card p-6 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="font-display text-lg font-bold text-brand-900">Submission history</h3>
              <p className="mt-0.5 text-xs text-brand-900/60">
                {history.length} submission{history.length === 1 ? '' : 's'} on file
              </p>
            </div>
            <Link to="/candidate/evaluations" className="link text-xs">
              View reports
            </Link>
          </div>

          {history.length === 0 ? (
            <p className="rounded-xl border border-dashed border-brand-200 py-8 text-center text-sm text-brand-900/55">
              No submissions uploaded yet.
            </p>
          ) : (
            <div className="space-y-3">
              {history.map((sub) => {
                const asm = assessments.find((a) => a.id === sub.assessmentId);
                const evaluation = evaluations.find((ev) => ev.submissionId === sub.id);
                const info = getDeadlineInfo(asm?.dueDate);
                return (
                  <div key={sub.id} className="rounded-xl border border-brand-100 bg-brand-50/30 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-bold text-brand-900">
                        {asm?.title ?? 'Assessment'}
                      </p>
                      <StatusBadge status={sub.status} />
                    </div>
                    <p className="mt-2 flex items-center gap-1.5 break-words text-xs font-medium text-brand-700">
                      <FileArchive className="h-3.5 w-3.5 shrink-0" />
                      {sub.fileName} ({sub.fileSizeKb} KB)
                    </p>
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-brand-900/55">
                      <Clock className="h-3.5 w-3.5" />
                      {sub.submittedAt}
                    </p>
                    {asm && (
                      <div className="mt-2">
                        <DeadlineBadge date={asm.dueDate} prefix="Deadline" compact />
                        <span className="ml-1.5 text-[11px] text-brand-900/50">
                          {info.label}
                        </span>
                      </div>
                    )}
                    {sub.notes && <p className="mt-2 text-xs text-brand-900/70">{sub.notes}</p>}
                    <div className="mt-3 border-t border-brand-100 pt-2.5 text-xs">
                      {evaluation ? (
                        <Link
                          to="/candidate/evaluations"
                          className="inline-flex items-center gap-1 font-semibold text-brand-700 hover:underline"
                        >
                          Evaluation report ready
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      ) : (
                        <span className="font-medium text-amber-800">
                          Waiting for evaluation — report will appear here when ready.
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
