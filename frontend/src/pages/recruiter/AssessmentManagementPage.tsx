import { useState, type FormEvent } from 'react';
import { PlusCircle, Calendar, Users, CheckCircle2 } from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import { useToast } from '../../context/ToastContext';
import { PageHeader } from '../../components/common/PageHeader';
import { StatusBadge } from '../../components/common/StatusBadge';
import { Modal } from '../../components/common/Modal';
import { formatDate } from '../../utils/format';

export function AssessmentManagementPage() {
  const { assessments, jobs, applications, createAssessment } = useAppData();
  const { showToast } = useToast();
  const [modalOpen, setModalOpen] = useState(false);

  const [title, setTitle] = useState('');
  const [jobId, setJobId] = useState(jobs[0]?.id ?? 'job-1');
  const [dueDate, setDueDate] = useState('2027-01-25');
  const [duration, setDuration] = useState('4–6 hours');
  const [description, setDescription] = useState('');
  const [instructionsText, setInstructionsText] = useState('');
  const [selectedCandidates, setSelectedCandidates] = useState<string[]>([]);

  const handleCreate = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim()) {
      showToast('Enter title and description', 'error');
      return;
    }
    createAssessment({
      jobId,
      title: title.trim(),
      description: description.trim(),
      instructions: instructionsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
      deliverables: ['Single .zip archive excluding dependencies', 'README.md with setup instructions'],
      dueDate,
      durationEstimate: duration,
      assignedCandidateIds: selectedCandidates,
    });
    showToast('Assessment created', 'success', `${title.trim()} assigned to ${selectedCandidates.length} candidate(s).`);
    setTitle('');
    setDescription('');
    setInstructionsText('');
    setSelectedCandidates([]);
    setModalOpen(false);
  };

  const toggleCandidate = (id: string) => {
    setSelectedCandidates((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  return (
    <div>
      <PageHeader
        title="Assessment Management"
        subtitle="Create practical project assignments, set deadlines, and assign candidates."
        actions={
          <button type="button" onClick={() => setModalOpen(true)} className="btn">
            <PlusCircle className="h-4 w-4" />
            Create Assessment
          </button>
        }
      />

      <div className="grid gap-5 lg:grid-cols-2">
        {assessments.map((asm) => {
          const job = jobs.find((j) => j.id === asm.jobId);
          return (
            <article key={asm.id} className="yg-card space-y-4 p-6">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-brand-600">
                    {job?.title ?? 'Role'}
                  </span>
                  <h3 className="mt-1 font-display text-lg font-extrabold text-brand-900">
                    {asm.title}
                  </h3>
                </div>
                <StatusBadge status={asm.status} />
              </div>
              <p className="text-sm text-brand-900/70">{asm.description}</p>
              <ul className="space-y-1.5 text-xs text-brand-900/75">
                {asm.instructions.map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-600" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <div className="flex flex-wrap gap-4 border-t border-brand-100 pt-4 text-xs font-medium text-brand-900/65">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 text-brand-600" />
                  Due {formatDate(asm.dueDate)}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Users className="h-3.5 w-3.5 text-brand-600" />
                  {asm.assignedCandidateIds.length} candidate(s) assigned
                </span>
              </div>
            </article>
          );
        })}
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Create practical assessment" size="lg">
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-brand-900/75">Assessment title</label>
              <input value={title} onChange={(e) => setTitle(e.target.value)} className="input" placeholder="e.g. REST API Mini Project" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-brand-900/75">Associated job</label>
              <select value={jobId} onChange={(e) => setJobId(e.target.value)} className="input">
                {jobs.map((j) => (
                  <option key={j.id} value={j.id}>{j.title}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-brand-900/75">Deadline</label>
              <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="input" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-brand-900/75">Estimated duration</label>
              <input value={duration} onChange={(e) => setDuration(e.target.value)} className="input" />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-brand-900/75">Description</label>
            <textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} className="input resize-none" />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-brand-900/75">Instructions (one per line)</label>
            <textarea rows={3} value={instructionsText} onChange={(e) => setInstructionsText(e.target.value)} className="input resize-none" placeholder="Use TypeScript&#10;Add README setup guide" />
          </div>

          <div>
            <p className="mb-2 text-xs font-semibold text-brand-900/75">Assign to candidates</p>
            <div className="flex flex-wrap gap-2">
              {applications.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => toggleCandidate(a.id)}
                  className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                    selectedCandidates.includes(a.id)
                      ? 'border-brand-600 bg-brand-600 text-white'
                      : 'border-brand-200 bg-white text-brand-900/75'
                  }`}
                >
                  {a.candidateName}
                </button>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn">Create &amp; Assign</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
