import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, FileArchive, Clock } from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import { useToast } from '../../context/ToastContext';
import { PageHeader } from '../../components/common/PageHeader';
import { FileUpload } from '../../components/common/FileUpload';
import { StatusBadge } from '../../components/common/StatusBadge';
import { formatDate } from '../../utils/format';

export function ProjectSubmissionPage() {
  const { assessments, applications, submissions, candidateProfile, submitProject } = useAppData();
  const { showToast } = useToast();

  const [selectedAssessmentId, setSelectedAssessmentId] = useState(assessments[0]?.id ?? '');
  const [notes, setNotes] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState('');
  const [confirmed, setConfirmed] = useState(false);

  const activeAssessment = assessments.find((a) => a.id === selectedAssessmentId);
  const matchingApp =
    applications.find(
      (a) =>
        a.jobId === activeAssessment?.jobId &&
        (a.candidateEmail === candidateProfile.email || a.candidateName === candidateProfile.name),
    ) ??
    applications.find((a) => a.candidateEmail === candidateProfile.email) ??
    applications[0];
  const history = submissions.filter(
    (s) => s.candidateName === candidateProfile.name || s.applicationId === matchingApp?.id,
  );

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!activeAssessment || !matchingApp) return;
    if (!file) {
      setError('Select your project ZIP archive before submitting.');
      return;
    }
    setError('');
    submitProject({
      assessmentId: activeAssessment.id,
      applicationId: matchingApp.id,
      candidateName: candidateProfile.name,
      fileName: file.name,
      fileSizeKb: Math.max(1, Math.round(file.size / 1024)),
      notes: notes.trim() || 'Submitted via candidate portal.',
    });
    setFile(null);
    setNotes('');
    setConfirmed(true);
    showToast('Project submitted', 'success', `${file.name} uploaded (demo).`);
  };

  return (
    <div>
      <PageHeader
        title="Project Submission"
        subtitle="Upload your completed assignment as a single ZIP archive and review past submissions."
      />

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Upload Form */}
        <section className="yg-card p-6 lg:col-span-7">
          <h3 className="font-display text-lg font-bold text-brand-900">Submit assignment archive</h3>

          {confirmed && (
            <div role="status" className="mt-4 flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
              <div>
                <p className="font-bold">Submission recorded (Demo)</p>
                <p className="mt-0.5 text-xs">
                  Your archive is now listed in Submission History and visible in the recruiter project evaluation queue.
                </p>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-5">
            <div>
              <label htmlFor="sub-assessment" className="mb-1.5 block text-sm font-semibold text-brand-900">
                Select assessment
              </label>
              <select
                id="sub-assessment"
                value={selectedAssessmentId}
                onChange={(e) => {
                  setSelectedAssessmentId(e.target.value);
                  setConfirmed(false);
                }}
                className="input"
              >
                {assessments.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.title} (Due {formatDate(a.dueDate)})
                  </option>
                ))}
              </select>
            </div>

            {activeAssessment && (
              <div className="rounded-xl border border-brand-100 bg-brand-50/50 p-4 text-xs text-brand-900/75">
                <p className="font-bold text-brand-900">Submission checklist</p>
                <ul className="mt-1.5 list-disc space-y-1 pl-4">
                  {activeAssessment.deliverables.map((d) => (
                    <li key={d}>{d}</li>
                  ))}
                </ul>
              </div>
            )}

            <FileUpload
              label="Project ZIP file"
              accept=".zip"
              maxSizeMb={20}
              helperText="Single .zip archive excluding node_modules or venv · Max 20 MB"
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

            <button type="submit" className="btn">
              Submit Project ZIP
            </button>
          </form>
        </section>

        {/* History */}
        <section className="yg-card p-6 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-display text-lg font-bold text-brand-900">Submission history</h3>
            <Link to="/candidate/evaluations" className="link text-xs">
              View reports
            </Link>
          </div>

          {history.length === 0 ? (
            <p className="py-8 text-center text-sm text-brand-900/55">
              No submissions uploaded yet.
            </p>
          ) : (
            <div className="space-y-3">
              {history.map((sub) => {
                const asm = assessments.find((a) => a.id === sub.assessmentId);
                return (
                  <div key={sub.id} className="rounded-xl border border-brand-100 bg-brand-50/30 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-bold text-brand-900">{asm?.title ?? 'Assessment'}</p>
                      <StatusBadge status={sub.status} />
                    </div>
                    <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-brand-700">
                      <FileArchive className="h-3.5 w-3.5" />
                      {sub.fileName} ({sub.fileSizeKb} KB)
                    </p>
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-brand-900/55">
                      <Clock className="h-3.5 w-3.5" />
                      {sub.submittedAt}
                    </p>
                    {sub.notes && (
                      <p className="mt-2 text-xs text-brand-900/70">{sub.notes}</p>
                    )}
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
