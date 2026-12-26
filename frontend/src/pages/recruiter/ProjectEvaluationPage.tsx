import { useState } from 'react';
import { FileArchive, Sparkles, ShieldCheck, Save, FileText, TestTube2 } from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import { useToast } from '../../context/ToastContext';
import { PageHeader } from '../../components/common/PageHeader';
import { StatusBadge } from '../../components/common/StatusBadge';
import { Modal } from '../../components/common/Modal';
import { ProgressBar } from '../../components/ui/ProgressBar';
import { EvaluationReportDetail } from '../../components/recruiter/EvaluationReportDetail';
import { EvaluationReport } from '../../types';

export function ProjectEvaluationPage() {
  const {
    submissions,
    evaluations,
    assessments,
    runMockEvaluation,
    saveEvaluationFeedback,
  } = useAppData();
  const { showToast } = useToast();
  const [feedbackDrafts, setFeedbackDrafts] = useState<Record<string, string>>({});
  const [detailReport, setDetailReport] = useState<EvaluationReport | null>(null);

  const handleEvaluate = (submissionId: string, name: string) => {
    const report = runMockEvaluation(submissionId);
    if (report) {
      showToast('Evaluation generated (demo)', 'success', `Simulated AI scorecard and test results ready for ${name}.`);
    }
  };

  const handleSaveFeedback = (evalId: string) => {
    const text = (feedbackDrafts[evalId] ?? '').trim();
    if (!text) {
      showToast('Enter feedback before saving', 'error');
      return;
    }
    saveEvaluationFeedback(evalId, text);
    // If the detail modal is open for this report, keep it in sync.
    setDetailReport((prev) => (prev && prev.id === evalId ? { ...prev, recruiterFeedback: text } : prev));
    showToast('Recruiter feedback saved', 'success');
  };

  return (
    <div className="space-y-8">
      <PageHeader
        title="Project Evaluation"
        subtitle="Inspect candidate ZIP submissions, review AI evaluation reports and test results, and add final recruiter feedback."
      />

      <div className="flex items-start gap-3 rounded-2xl border border-brand-200 bg-brand-50/70 p-4 text-sm text-brand-900/80">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-brand-600" />
        <p>
          <strong>Decision support only:</strong> Automated rubric scores and simulated test results help prioritize technical reviews. Always pair AI insights with your own assessment before selecting candidates.
        </p>
      </div>

      {/* Submissions Queue */}
      <section className="space-y-4">
        <h3 className="font-display text-lg font-bold text-brand-900">Candidate submissions</h3>
        {submissions.length === 0 ? (
          <div className="yg-card p-8 text-center text-sm text-brand-900/60">
            No project submissions yet. Submissions from candidates will appear here.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {submissions.map((sub) => {
              const asm = assessments.find((a) => a.id === sub.assessmentId);
              const report = evaluations.find((e) => e.submissionId === sub.id);
              return (
                <article key={sub.id} className="yg-card flex flex-col justify-between p-5">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-bold text-brand-900">{sub.candidateName}</p>
                      <StatusBadge status={sub.status} />
                    </div>
                    <p className="mt-1 text-xs font-medium text-brand-600">{asm?.title ?? 'Assessment'}</p>
                    <p className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-brand-900/80">
                      <FileArchive className="h-4 w-4 text-brand-600" />
                      {sub.fileName} ({sub.fileSizeKb} KB)
                    </p>
                    <p className="mt-1 text-[11px] text-brand-900/55">{sub.submittedAt}</p>
                    {sub.notes && <p className="mt-2 text-xs text-brand-900/70">{sub.notes}</p>}
                  </div>

                  {sub.status === 'Waiting for evaluation' && (
                    <button
                      type="button"
                      onClick={() => handleEvaluate(sub.id, sub.candidateName)}
                      className="btn mt-4 w-full py-2 text-xs"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      Run Demo Evaluation
                    </button>
                  )}
                  {sub.status === 'Evaluated' && report && (
                    <button
                      type="button"
                      onClick={() => setDetailReport(report)}
                      className="btn-secondary mt-4 w-full py-2 text-xs"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      View Detailed Report ({report.overallScore}/100)
                    </button>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Evaluation Reports */}
      <section className="space-y-5">
        <h3 className="font-display text-lg font-bold text-brand-900">Evaluation reports</h3>
        {evaluations.length === 0 && (
          <div className="yg-card p-8 text-center text-sm text-brand-900/60">
            No evaluation reports yet. Run a demo evaluation on a submitted project to generate one.
          </div>
        )}
        {evaluations.map((report) => {
          const passed = report.testResults.filter((t) => t.status === 'Passed').length;
          const failed = report.testResults.filter((t) => t.status === 'Failed').length;
          const warning = report.testResults.filter((t) => t.status === 'Warning').length;
          return (
            <article key={report.id} className="yg-card space-y-5 p-6">
              <div className="flex flex-col justify-between gap-4 border-b border-brand-100 pb-4 sm:flex-row sm:items-center">
                <div>
                  <h4 className="font-display text-xl font-extrabold text-brand-900">{report.title}</h4>
                  <p className="mt-1 max-w-2xl text-sm text-brand-900/70">{report.summary}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
                    <TestTube2 className="h-3.5 w-3.5 text-brand-600" />
                    <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-emerald-800">{passed} passed</span>
                    <span className="rounded-full bg-rose-50 px-2 py-0.5 text-rose-800">{failed} failed</span>
                    <span className="rounded-full bg-amber-50 px-2 py-0.5 text-amber-800">{warning} warning</span>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <div className="rounded-2xl bg-brand-900 px-5 py-2.5 text-white">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-brand-200">Overall</p>
                    <p className="font-display text-2xl font-extrabold">{report.overallScore}/100</p>
                  </div>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {report.scores.map((s) => (
                  <div key={s.label} className="rounded-xl border border-brand-100 bg-brand-50/40 p-3.5">
                    <ProgressBar label={s.label} value={s.score} showValue />
                    <p className="mt-2 text-[11px] text-brand-900/65">{s.note}</p>
                  </div>
                ))}
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-xl border border-emerald-100 bg-emerald-50/30 p-4">
                  <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-emerald-800">Strengths</p>
                  <ul className="list-inside list-disc space-y-1 text-xs text-brand-900/75">
                    {report.strengths.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-xl border border-amber-100 bg-amber-50/30 p-4">
                  <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-amber-800">Areas to improve</p>
                  <ul className="list-inside list-disc space-y-1 text-xs text-brand-900/75">
                    {report.improvements.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setDetailReport(report)}
                  className="btn-secondary px-4 py-2 text-xs"
                >
                  <FileText className="h-3.5 w-3.5" />
                  View Detailed Report &amp; Test Results
                </button>
              </div>

              <div className="rounded-xl border border-brand-100 bg-surface-subtle p-4">
                <label
                  htmlFor={`feedback-${report.id}`}
                  className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-brand-900/60"
                >
                  Recruiter feedback note
                </label>
                <textarea
                  id={`feedback-${report.id}`}
                  rows={2}
                  value={feedbackDrafts[report.id] ?? report.recruiterFeedback}
                  onChange={(e) => setFeedbackDrafts((prev) => ({ ...prev, [report.id]: e.target.value }))}
                  className="input resize-none"
                  placeholder="Write final evaluation feedback visible to the candidate…"
                />
                <button
                  type="button"
                  onClick={() => handleSaveFeedback(report.id)}
                  className="btn mt-3 px-4 py-2 text-xs"
                >
                  <Save className="h-3.5 w-3.5" />
                  Save Recruiter Feedback
                </button>
              </div>
            </article>
          );
        })}
      </section>

      <Modal
        open={Boolean(detailReport)}
        onClose={() => setDetailReport(null)}
        title="Detailed evaluation report"
        subtitle={detailReport ? `${detailReport.candidateName} · ${detailReport.title}` : undefined}
        size="xl"
      >
        {detailReport && <EvaluationReportDetail report={detailReport} />}
      </Modal>
    </div>
  );
}
