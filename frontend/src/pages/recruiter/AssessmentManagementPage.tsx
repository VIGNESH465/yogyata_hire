import { useState, type FormEvent } from 'react';
import {
  PlusCircle,
  Calendar,
  Users,
  CheckCircle2,
  Pencil,
  CalendarPlus,
  Lock,
  RotateCcw,
} from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import { useToast } from '../../context/ToastContext';
import { PageHeader } from '../../components/common/PageHeader';
import { StatusBadge } from '../../components/common/StatusBadge';
import { Modal } from '../../components/common/Modal';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { formatDate } from '../../utils/format';
import { getDeadlineInfo, parseDateValue, startOfDay } from '../../utils/dates';
import { Assessment } from '../../types';

function toDateInput(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function extendDate(value: string, days: number): string {
  const today = startOfDay(new Date());
  const current = parseDateValue(value);
  const base = current && startOfDay(current).getTime() >= today.getTime() ? startOfDay(current) : today;
  const next = new Date(base);
  next.setDate(next.getDate() + days);
  return toDateInput(next);
}

const DEFAULT_DURATION = '4–6 hours';
const DEFAULT_DELIVERABLES = 'Single .zip archive excluding dependencies\nREADME.md with setup instructions';

export function AssessmentManagementPage() {
  const { assessments, jobs, applications, createAssessment, updateAssessment } = useAppData();
  const { showToast } = useToast();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmClose, setConfirmClose] = useState<Assessment | null>(null);

  const [title, setTitle] = useState('');
  const [jobId, setJobId] = useState(jobs[0]?.id ?? 'job-1');
  const [dueDate, setDueDate] = useState('2027-01-25');
  const [duration, setDuration] = useState(DEFAULT_DURATION);
  const [description, setDescription] = useState('');
  const [instructionsText, setInstructionsText] = useState('');
  const [deliverablesText, setDeliverablesText] = useState(DEFAULT_DELIVERABLES);
  const [selectedCandidates, setSelectedCandidates] = useState<string[]>([]);
  const [formError, setFormError] = useState('');

  const openCreate = () => {
    setEditingId(null);
    setTitle('');
    setJobId(jobs[0]?.id ?? 'job-1');
    setDueDate('2027-01-25');
    setDuration(DEFAULT_DURATION);
    setDescription('');
    setInstructionsText('');
    setDeliverablesText(DEFAULT_DELIVERABLES);
    setSelectedCandidates([]);
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (assessment: Assessment) => {
    setEditingId(assessment.id);
    setTitle(assessment.title);
    setJobId(assessment.jobId);
    setDueDate(assessment.dueDate);
    setDuration(assessment.durationEstimate);
    setDescription(assessment.description);
    setInstructionsText(assessment.instructions.join('\n'));
    setDeliverablesText(assessment.deliverables.join('\n'));
    setSelectedCandidates(assessment.assignedCandidateIds);
    setFormError('');
    setModalOpen(true);
  };

  const splitLines = (value: string) =>
    value
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim() || !dueDate) {
      setFormError('Enter a title, description, and deadline.');
      return;
    }
    const payload = {
      jobId,
      title: title.trim(),
      description: description.trim(),
      instructions: splitLines(instructionsText),
      deliverables: splitLines(deliverablesText).length
        ? splitLines(deliverablesText)
        : splitLines(DEFAULT_DELIVERABLES),
      dueDate,
      durationEstimate: duration.trim() || DEFAULT_DURATION,
      assignedCandidateIds: selectedCandidates,
    };

    if (editingId) {
      updateAssessment(editingId, payload);
      showToast('Assessment updated', 'success', `${payload.title} saved with deadline ${formatDate(dueDate)}.`);
    } else {
      createAssessment(payload);
      showToast(
        'Assessment created',
        'success',
        `${payload.title} assigned to ${selectedCandidates.length} candidate(s).`,
      );
    }
    setModalOpen(false);
  };

  const toggleCandidate = (id: string) => {
    setSelectedCandidates((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const handleExtend = (assessment: Assessment, days: number) => {
    const nextDue = extendDate(assessment.dueDate, days);
    updateAssessment(assessment.id, { dueDate: nextDue });
    showToast('Deadline extended', 'success', `${assessment.title} is now due ${formatDate(nextDue)}.`);
  };

  const setStatus = (assessment: Assessment, status: Assessment['status']) => {
    updateAssessment(assessment.id, { status });
    showToast(
      status === 'Closed' ? 'Assessment closed' : 'Assessment reopened',
      'success',
      `${assessment.title} is now ${status}.`,
    );
    setConfirmClose(null);
  };

  return (
    <div>
      <PageHeader
        title="Assessment Management"
        subtitle="Create and edit practical project assignments, manage deadlines, and assign candidates."
        actions={
          <button type="button" onClick={openCreate} className="btn">
            <PlusCircle className="h-4 w-4" />
            Create Assessment
          </button>
        }
      />

      {assessments.length === 0 ? (
        <div className="yg-card p-8 text-center text-sm text-brand-900/60">
          No assessments yet. Create one to assign practical work to candidates.
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          {assessments.map((asm) => {
            const job = jobs.find((j) => j.id === asm.jobId);
            const deadline = getDeadlineInfo(asm.dueDate);
            const isClosed = asm.status === 'Closed';
            return (
              <article key={asm.id} className="yg-card flex flex-col gap-4 p-6">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <span className="text-xs font-bold uppercase tracking-wider text-brand-600">
                      {job?.title ?? 'Role'}
                    </span>
                    <h3 className="mt-1 font-display text-lg font-extrabold text-brand-900">
                      {asm.title}
                    </h3>
                  </div>
                  <div className="flex shrink-0 flex-wrap justify-end gap-2">
                    <StatusBadge status={asm.status} />
                    {!isClosed && deadline.state !== 'None' && (
                      <StatusBadge status={deadline.shortLabel} />
                    )}
                  </div>
                </div>

                <p className="text-sm text-brand-900/70">{asm.description}</p>

                {asm.instructions.length > 0 && (
                  <ul className="space-y-1.5 text-xs text-brand-900/75">
                    {asm.instructions.map((item) => (
                      <li key={item} className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-600" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                )}

                <div className="flex flex-wrap gap-x-4 gap-y-2 border-t border-brand-100 pt-4 text-xs font-medium text-brand-900/65">
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5 text-brand-600" />
                    Due {formatDate(asm.dueDate)}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Users className="h-3.5 w-3.5 text-brand-600" />
                    {asm.assignedCandidateIds.length} assigned
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    Duration: {asm.durationEstimate}
                  </span>
                </div>

                {/* Deadline management */}
                <div className="rounded-xl border border-brand-100 bg-brand-50/40 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-brand-900/70">
                      {isClosed
                        ? `Closed · deadline was ${formatDate(asm.dueDate)}`
                        : deadline.label}
                    </p>
                    {!isClosed && (
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => handleExtend(asm, 3)}
                          className="btn-secondary px-2.5 py-1.5 text-xs"
                          title="Extend deadline by 3 days"
                        >
                          <CalendarPlus className="h-3.5 w-3.5" />
                          +3 days
                        </button>
                        <button
                          type="button"
                          onClick={() => handleExtend(asm, 7)}
                          className="btn-secondary px-2.5 py-1.5 text-xs"
                          title="Extend deadline by 7 days"
                        >
                          <CalendarPlus className="h-3.5 w-3.5" />
                          +7 days
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-brand-100 pt-4">
                  <button
                    type="button"
                    onClick={() => openEdit(asm)}
                    className="btn-secondary px-3 py-1.5 text-xs"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit
                  </button>
                  {isClosed ? (
                    <button
                      type="button"
                      onClick={() => setStatus(asm, 'Active')}
                      className="btn-ghost px-3 py-1.5 text-xs text-emerald-700 hover:bg-emerald-50"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Reopen
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmClose(asm)}
                      className="btn-ghost px-3 py-1.5 text-xs text-rose-700 hover:bg-rose-50"
                    >
                      <Lock className="h-3.5 w-3.5" />
                      Close
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit practical assessment' : 'Create practical assessment'}
        subtitle={
          editingId
            ? 'Changes are immediately reflected in the candidate portal.'
            : 'Define the brief, deadline, deliverables, and candidates.'
        }
        size="lg"
      >
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="asm-title" className="mb-1 block text-xs font-semibold text-brand-900/75">
                Assessment title
              </label>
              <input
                id="asm-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="input"
                placeholder="e.g. REST API Mini Project"
              />
            </div>
            <div>
              <label htmlFor="asm-job" className="mb-1 block text-xs font-semibold text-brand-900/75">
                Associated job
              </label>
              <select id="asm-job" value={jobId} onChange={(e) => setJobId(e.target.value)} className="input">
                {jobs.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="asm-due" className="mb-1 block text-xs font-semibold text-brand-900/75">
                Deadline
              </label>
              <input
                id="asm-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="input"
              />
            </div>
            <div>
              <label htmlFor="asm-duration" className="mb-1 block text-xs font-semibold text-brand-900/75">
                Estimated duration
              </label>
              <input
                id="asm-duration"
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                className="input"
              />
            </div>
          </div>

          <div>
            <label htmlFor="asm-desc" className="mb-1 block text-xs font-semibold text-brand-900/75">
              Description
            </label>
            <textarea
              id="asm-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="input resize-none"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="asm-instructions" className="mb-1 block text-xs font-semibold text-brand-900/75">
                Instructions (one per line)
              </label>
              <textarea
                id="asm-instructions"
                rows={3}
                value={instructionsText}
                onChange={(e) => setInstructionsText(e.target.value)}
                className="input resize-none"
                placeholder={'Use TypeScript\nAdd README setup guide'}
              />
            </div>
            <div>
              <label htmlFor="asm-deliverables" className="mb-1 block text-xs font-semibold text-brand-900/75">
                Deliverables (one per line)
              </label>
              <textarea
                id="asm-deliverables"
                rows={3}
                value={deliverablesText}
                onChange={(e) => setDeliverablesText(e.target.value)}
                className="input resize-none"
              />
            </div>
          </div>

          <div>
            <p className="mb-2 text-xs font-semibold text-brand-900/75">
              Assign to candidates ({selectedCandidates.length} selected)
            </p>
            <div className="flex flex-wrap gap-2">
              {applications.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => toggleCandidate(a.id)}
                  aria-pressed={selectedCandidates.includes(a.id)}
                  className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                    selectedCandidates.includes(a.id)
                      ? 'border-brand-600 bg-brand-600 text-white'
                      : 'border-brand-200 bg-white text-brand-900/75 hover:border-brand-400'
                  }`}
                >
                  {a.candidateName}
                </button>
              ))}
            </div>
          </div>

          {formError && <p className="text-xs font-medium text-rose-600">{formError}</p>}

          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" className="btn">
              {editingId ? 'Save Changes' : 'Create & Assign'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmClose)}
        title="Close this assessment?"
        description={
          confirmClose
            ? `"${confirmClose.title}" will be marked Closed. Candidates will see it as closed and will not be able to submit new work. You can reopen it later.`
            : ''
        }
        confirmLabel="Close assessment"
        tone="danger"
        onConfirm={() => confirmClose && setStatus(confirmClose, 'Closed')}
        onCancel={() => setConfirmClose(null)}
      />
    </div>
  );
}
