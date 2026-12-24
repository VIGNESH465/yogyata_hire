import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, Clock, CheckCircle2, ArrowRight, PlayCircle, Download } from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import { PageHeader } from '../../components/common/PageHeader';
import { StatusBadge } from '../../components/common/StatusBadge';
import { Modal } from '../../components/common/Modal';
import { formatDate } from '../../utils/format';
import { Assessment } from '../../types';

export function CandidateAssessmentsPage() {
  const { assessments, jobs, submissions } = useAppData();
  const [activeModal, setActiveModal] = useState<Assessment | null>(null);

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

  return (
    <div>
      <PageHeader
        title="Assessments"
        subtitle="Review practical project briefs, deadlines, and instructions before submitting your solution."
      />

      <div className="grid gap-5 lg:grid-cols-2">
        {assessments.map((asm) => {
          const job = jobs.find((j) => j.id === asm.jobId);
          const alreadySubmitted = submissions.some((s) => s.assessmentId === asm.id && s.applicationId === 'app-201');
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
                  <StatusBadge status={alreadySubmitted ? 'Evaluated' : asm.status} />
                </div>

                <p className="mt-3 text-sm leading-relaxed text-brand-900/70">{asm.description}</p>

                <div className="mt-4 flex flex-wrap gap-4 text-xs font-medium text-brand-900/65">
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5 text-brand-600" />
                    Deadline: {formatDate(asm.dueDate)}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5 text-brand-600" />
                    Est. {asm.durationEstimate}
                  </span>
                </div>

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
                  Start Assessment
                </button>
                <Link to="/candidate/submissions" className="btn-secondary">
                  Upload Project ZIP
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </article>
          );
        })}
      </div>

      <Modal
        open={Boolean(activeModal)}
        onClose={() => setActiveModal(null)}
        title={activeModal?.title ?? 'Assessment Brief'}
        subtitle={`Deadline: ${activeModal ? formatDate(activeModal.dueDate) : ''} · Estimated ${activeModal?.durationEstimate ?? ''}`}
        size="lg"
      >
        {activeModal && (
          <div className="space-y-5 text-sm">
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
              Build your solution locally, exclude heavy folders like <code>node_modules</code> or virtual environments, and upload a single <code>.zip</code> archive on the Project Submission screen.
            </div>

            <div className="flex flex-wrap justify-end gap-3 pt-2">
              <button type="button" onClick={() => downloadBrief(activeModal)} className="btn-secondary">
                <Download className="h-4 w-4" />
                Download Brief (.md)
              </button>
              <button type="button" onClick={() => setActiveModal(null)} className="btn-secondary">
                Close
              </button>
              <Link to="/candidate/submissions" onClick={() => setActiveModal(null)} className="btn">
                Proceed to Submission
              </Link>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
