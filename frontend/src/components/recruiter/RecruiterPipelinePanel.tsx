import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileText,
  Mail,
  ShieldAlert,
  Trophy,
  XCircle,
} from 'lucide-react';
import { pipelineService } from '../../services/pipelineService';
import type { PipelineRecruiterResponse } from '../../types/pipeline';
import { useToast } from '../../context/ToastContext';
import { downloadInterviewReportPdf } from '../../utils/interviewReportPdf';
import { OfferCountdownTimer } from '../common/OfferCountdownTimer';
import { formatDateTime } from '../../utils/format';

interface RecruiterPipelinePanelProps {
  applicationId: string;
  applicationStatus: string;
  onDecisionRecorded?: () => void;
}

export function RecruiterPipelinePanel({
  applicationId,
  applicationStatus,
  onDecisionRecorded,
}: RecruiterPipelinePanelProps) {
  const { showToast } = useToast();
  const [report, setReport] = useState<PipelineRecruiterResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [customNote, setCustomNote] = useState('');
  const [compensationAmount, setCompensationAmount] = useState('');
  const [showQA, setShowQA] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await pipelineService.getRecruiterPipeline(applicationId);
      setReport(data);
    } catch {
      setReport(null);
    } finally {
      setLoading(false);
    }
  }, [applicationId]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleDecision = async (decision: 'select' | 'reject') => {
    setBusy(true);
    try {
      const updated = await pipelineService.decideCandidate(applicationId, {
        decision,
        custom_note: customNote.trim() || undefined,
        compensation_amount:
          decision === 'select' && compensationAmount.trim()
            ? Number(compensationAmount)
            : undefined,
      });
      setReport(updated);
      setCustomNote('');
      showToast(
        decision === 'select'
          ? 'Candidate selected — AI HR message & 24h offer sent!'
          : 'Candidate rejected — polite AI HR message sent.',
        decision === 'select' ? 'success' : 'info',
      );
      onDecisionRecorded?.();
    } catch (err) {
      showToast((err as Error).message || 'Could not record decision.', 'error');
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="rounded-2xl border border-brand-100 bg-brand-50/40 p-4 text-xs text-brand-900/60">
        Loading AI interview pipeline report...
      </div>
    );
  }

  if (!report) {
    return (
      <div className="rounded-2xl border border-brand-100 bg-brand-50/30 p-4 text-xs text-brand-900/65">
        Automated AI interview pipeline has not been started by the candidate yet.
      </div>
    );
  }

  const isTerminal = ['selected', 'rejected', 'withdrawn'].includes(applicationStatus);

  return (
    <section className="space-y-4 rounded-2xl border-2 border-brand-200 bg-brand-50/30 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-brand-100 pb-3">
        <div>
          <h2 className="flex items-center gap-2 font-display text-lg font-extrabold text-brand-900">
            <Trophy className="h-5 w-5 text-brand-600" />
            AI Interview Marks &amp; Evaluation Report
          </h2>
          <p className="text-xs text-brand-900/60">
            Vacancies: <strong>{report.vacancies_snapshot ?? report.vacancies_count}</strong> ·
            Dynamic Eligibility Cutoff: <strong>{(report.final_cutoff_percentage ?? 70).toFixed(0)}%</strong> ·
            Stage: <strong className="capitalize">{report.stage.replace(/_/g, ' ')}</strong>
          </p>
        </div>

        <button
          type="button"
          onClick={() => void downloadInterviewReportPdf(report)}
          className="btn py-2 text-xs"
        >
          <Download className="h-4 w-4" />
          Download Full Report (PDF)
        </button>
      </div>

      {/* 4 Score Cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-brand-100 bg-white p-3.5">
          <p className="text-[11px] font-bold uppercase text-brand-900/55">Resume Screening</p>
          <p className="mt-1 font-display text-2xl font-extrabold text-brand-900">
            {report.resume_score != null ? `${report.resume_score.toFixed(0)}/100` : '—'}
          </p>
          <p className={`text-[11px] font-semibold ${report.resume_eligible ? 'text-emerald-700' : 'text-rose-600'}`}>
            Cutoff: 60/100 {report.resume_eligible != null ? (report.resume_eligible ? '· Eligible' : '· Below') : ''}
          </p>
        </div>

        <div className="rounded-xl border border-brand-100 bg-white p-3.5">
          <p className="text-[11px] font-bold uppercase text-brand-900/55">Assessment Score</p>
          <p className="mt-1 font-display text-2xl font-extrabold text-brand-900">
            {report.assessment_score != null ? `${report.assessment_score.toFixed(0)}%` : '—'}
          </p>
          <p className="text-[11px] text-brand-900/65">
            Pass: 80% · Tab switches: {report.assessment_tab_switches}/{report.max_tab_switches}
          </p>
        </div>

        <div className="rounded-xl border border-brand-100 bg-white p-3.5">
          <p className="text-[11px] font-bold uppercase text-brand-900/55">Project Debugging</p>
          <p className="mt-1 font-display text-2xl font-extrabold text-brand-900">
            {report.debug_score != null ? `${report.debug_score.toFixed(0)}%` : '—'}
          </p>
          <p className="text-[11px] text-brand-900/65">
            Pass: 85% · Tab switches: {report.debug_tab_switches}/{report.max_tab_switches}
          </p>
        </div>

        <div className="rounded-xl border border-brand-100 bg-white p-3.5">
          <p className="text-[11px] font-bold uppercase text-brand-900/55">Final Overall Score</p>
          <p className="mt-1 font-display text-2xl font-extrabold text-brand-900">
            {report.final_overall_score != null ? `${report.final_overall_score.toFixed(1)}%` : '—'}
          </p>
          <p
            className={`text-[11px] font-bold ${
              report.final_cleared === true
                ? 'text-emerald-700'
                : report.final_cleared === false
                  ? 'text-rose-600'
                  : 'text-slate-500'
            }`}
          >
            {report.final_cleared === true
              ? 'Cleared — Ready for HR'
              : report.final_cleared === false
                ? 'Did not clear cutoff'
                : `Cutoff: ${(report.final_cutoff_percentage ?? 70).toFixed(0)}%`}
          </p>
        </div>
      </div>

      {/* Tab-switch integrity notice */}
      {(report.stage === 'malpractice_rejected' || report.assessment_auto_submitted_reason || report.debug_auto_submitted_reason) && (
        <div className="flex items-start gap-2 rounded-xl border-2 border-rose-300 bg-rose-50 p-3 text-xs font-semibold text-rose-800">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <div>
            {report.stage === 'malpractice_rejected' && (
              <p className="font-extrabold uppercase">Malpractice Detected — Automatically Marked FAIL &amp; Rejected</p>
            )}
            {report.assessment_auto_submitted_reason && <p>Assessment: {report.assessment_auto_submitted_reason}</p>}
            {report.debug_auto_submitted_reason && <p>Debugging: {report.debug_auto_submitted_reason}</p>}
          </div>
        </div>
      )}

      {/* Expandable Q&A + Debug Code Solution preview */}
      <div className="rounded-xl border border-brand-100 bg-white p-4">
        <button
          type="button"
          onClick={() => setShowQA((v) => !v)}
          className="flex w-full items-center justify-between text-left text-xs font-bold text-brand-900"
        >
          <span className="flex items-center gap-1.5">
            <FileText className="h-4 w-4 text-brand-600" />
            {showQA ? 'Hide' : 'Preview'} Questions Asked, Candidate Responses &amp; Solutions ({report.assessment_questions_full.length})
          </span>
          <span className="text-brand-600">{showQA ? '▲' : '▼'}</span>
        </button>
        {showQA && (
          <div className="mt-3 space-y-3 border-t border-brand-100 pt-3 text-xs">
            {report.assessment_questions_full.map((q, idx) => (
              <div key={q.id} className="rounded-lg bg-slate-50 p-3">
                <p className="font-semibold text-slate-900">
                  Q{idx + 1}. [{q.source.toUpperCase()}] {q.prompt}
                </p>
                <p className={q.is_correct ? 'mt-1 text-emerald-700' : 'mt-1 text-rose-700'}>
                  Candidate: <strong>{q.selected_answer ?? 'No answer'}</strong> ({q.is_correct ? 'Correct' : 'Incorrect'})
                </p>
                <p className="text-brand-800">
                  Solution: <strong>{q.correct_answer}</strong>
                </p>
              </div>
            ))}
            {report.debug_project_title && (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2">
                <p className="font-bold text-slate-900">
                  Debug Project: {report.debug_project_title} ({report.debug_language})
                </p>
                {report.debug_feedback && <p className="text-slate-700">{report.debug_feedback}</p>}
                {report.debug_candidate_code && (
                  <div>
                    <p className="font-semibold text-slate-700">Candidate Submitted Code:</p>
                    <pre className="mt-1 overflow-x-auto rounded bg-slate-900 p-2.5 font-mono text-[11px] text-emerald-200">
                      {report.debug_candidate_code}
                    </pre>
                  </div>
                )}
                {report.debug_expected_solution && (
                  <div>
                    <p className="font-semibold text-slate-700">Expected Solution:</p>
                    <pre className="mt-1 overflow-x-auto rounded bg-slate-900 p-2.5 font-mono text-[11px] text-sky-200">
                      {report.debug_expected_solution}
                    </pre>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Existing HR Message OR Select / Reject Controls */}
      {report.hr_message ? (
        <div className="rounded-xl border border-brand-200 bg-white p-4 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 text-sm font-bold text-brand-900">
              <Mail className="h-4 w-4 text-brand-600" />
              Auto-Generated HR Message ({report.recruiter_decision?.toUpperCase()})
            </p>
            {report.recruiter_decision === 'selected' &&
              report.offer_status === 'sent' &&
              report.offer_expires_at && (
                <OfferCountdownTimer expiresAt={report.offer_expires_at} onExpire={load} />
              )}
          </div>
          <p className="whitespace-pre-line text-xs leading-relaxed text-brand-900/80">
            {report.hr_message}
          </p>
          {report.recruiter_decided_at && (
            <p className="text-[11px] text-slate-500">Sent {formatDateTime(report.recruiter_decided_at)}</p>
          )}
        </div>
      ) : !isTerminal ? (
        <div className="rounded-xl border border-brand-200 bg-white p-4 space-y-3">
          <p className="text-sm font-bold text-brand-900">
            Recruiter Decision (Sends Automatic AI HR Message)
          </p>
          <p className="text-xs text-brand-900/65">
            Selecting automatically sends a congratulatory message directly to the candidate&apos;s <strong>Inbox</strong> with an offer letter and a <strong>24-hour acceptance timer</strong>.
            Rejecting automatically sends a polite apology and thank-you message to their Inbox.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              type="number"
              min={1}
              className="input text-xs"
              placeholder="Offer compensation (optional, defaults to job salary)"
              value={compensationAmount}
              onChange={(e) => setCompensationAmount(e.target.value)}
            />
            <input
              className="input text-xs"
              placeholder="Optional HR note / feedback to include in message"
              value={customNote}
              onChange={(e) => setCustomNote(e.target.value)}
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleDecision('select')}
              className="btn py-2 text-xs"
            >
              <CheckCircle2 className="h-4 w-4" />
              {busy ? 'Sending…' : 'Select & Send 24h Offer'}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleDecision('reject')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
            >
              <XCircle className="h-4 w-4" />
              Reject with Auto HR Message
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
