import { useCallback, useEffect, useState } from 'react';
import { Mic, Play, Send, CheckCircle2 } from 'lucide-react';
import { interviewService } from '../../services/interviewService';
import type { InterviewCandidateResponse } from '../../types/api';
import { useToast } from '../../context/ToastContext';
import { PageHeader } from '../../components/common/PageHeader';
import { LoadingState } from '../../components/common/LoadingState';
import { ErrorState } from '../../components/common/ErrorState';
import { EmptyState } from '../../components/common/EmptyState';
import { StatusBadge } from '../../components/common/StatusBadge';
import { formatDateTime } from '../../utils/format';

export function CandidateInterviewPage() {
  const { showToast } = useToast();
  const [sessions, setSessions] = useState<InterviewCandidateResponse[]>([]);
  const [active, setActive] = useState<InterviewCandidateResponse | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await interviewService.listMySessions({ page_size: 20 });
      setSessions(res.items);
    } catch (err) {
      setError((err as Error).message || 'Could not load AI interviews.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const openSession = async (session: InterviewCandidateResponse) => {
    try {
      const updated = session.status === 'assigned'
        ? await interviewService.startSession(session.id)
        : await interviewService.getMySession(session.id);
      setActive(updated);
      const initial: Record<string, string> = {};
      updated.questions.forEach((q) => {
        initial[q.id] = q.candidate_answer ?? '';
      });
      setDrafts(initial);
      await load();
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  const saveAnswer = async (questionId: string) => {
    if (!active) return;
    const answer = (drafts[questionId] ?? '').trim();
    if (!answer) {
      showToast('Enter an answer before saving.', 'error');
      return;
    }
    setBusy(true);
    try {
      const updated = await interviewService.submitAnswer(active.id, questionId, answer);
      setActive(updated);
      showToast('Answer saved', 'success');
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const completeSession = async () => {
    if (!active) return;
    setBusy(true);
    try {
      const updated = await interviewService.completeSession(active.id);
      setActive(updated);
      showToast('Interview completed & evaluated', 'success');
      await load();
    } catch (err) {
      showToast((err as Error).message || 'Could not complete interview.', 'error');
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <LoadingState label="Loading AI interviews..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  if (active) {
    const allSaved = active.questions.every((q) => Boolean(q.candidate_answer?.trim()));
    return (
      <div className="space-y-6">
        <PageHeader
          title={`AI Interview — ${active.job_title ?? 'Role'}`}
          subtitle={`Difficulty: ${active.difficulty} · ${active.question_count} questions · Provider: ${active.provider}`}
          actions={
            <button type="button" onClick={() => setActive(null)} className="btn-secondary text-xs">
              Back to interviews
            </button>
          }
        />

        {active.status === 'completed' && active.candidate_feedback && (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-950">
            <p className="flex items-center gap-2 font-bold">
              <CheckCircle2 className="h-5 w-5 text-emerald-600" />
              Interview completed {active.completed_at ? `on ${formatDateTime(active.completed_at)}` : ''}
            </p>
            <p className="mt-2">{active.candidate_feedback}</p>
          </div>
        )}

        <div className="space-y-4">
          {active.questions.map((q, idx) => (
            <article key={q.id} className="yg-card space-y-3 p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-semibold text-brand-700">
                  Q{idx + 1} · {q.category}
                </span>
                {q.answered_at && (
                  <span className="text-xs text-emerald-700 font-semibold">Saved</span>
                )}
              </div>
              <p className="font-bold text-brand-900">{q.question_text}</p>
              {active.status === 'completed' ? (
                <div className="space-y-2 text-sm">
                  <p className="rounded-xl bg-slate-50 p-3 text-brand-900/80">{q.candidate_answer}</p>
                  {q.feedback && (
                    <p className="rounded-xl bg-brand-50/70 p-3 text-xs text-brand-900/80">
                      <strong>Feedback:</strong> {q.feedback}
                    </p>
                  )}
                </div>
              ) : (
                <div className="space-y-2">
                  <textarea
                    className="input min-h-24 text-sm"
                    placeholder="Type your response..."
                    value={drafts[q.id] ?? ''}
                    onChange={(e) => setDrafts((prev) => ({ ...prev, [q.id]: e.target.value }))}
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => saveAnswer(q.id)}
                    className="btn-secondary py-1.5 text-xs"
                  >
                    <Send className="h-3.5 w-3.5" />
                    Save answer
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>

        {active.status !== 'completed' && (
          <button
            type="button"
            disabled={busy || !allSaved}
            onClick={completeSession}
            className="btn disabled:opacity-50"
          >
            <CheckCircle2 className="h-4 w-4" />
            {busy ? 'Evaluating…' : 'Complete & submit interview'}
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Interview"
        subtitle="Role-specific written interviews generated and evaluated by the configured LLM provider. Internal numeric scores and rubric keys are withheld."
      />
      {sessions.length === 0 ? (
        <EmptyState
          title="No AI interviews assigned"
          description="When a recruiter initiates an AI interview for your application, it will appear here."
        />
      ) : (
        <div className="space-y-4">
          {sessions.map((s) => (
            <article key={s.id} className="yg-card flex flex-wrap items-center justify-between gap-4 p-6">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <Mic className="h-4 w-4 text-brand-600" />
                  <h3 className="font-display text-lg font-bold text-brand-900">{s.job_title ?? 'Role'}</h3>
                  <StatusBadge status={s.status} />
                </div>
                <p className="mt-1 text-xs text-brand-900/60">
                  {s.company_name ?? 'Employer'} · {s.question_count} questions · {s.difficulty} · {s.duration_minutes} mins
                </p>
              </div>
              <button type="button" onClick={() => openSession(s)} className="btn py-2 text-xs">
                <Play className="h-3.5 w-3.5" />
                {s.status === 'completed' ? 'View feedback' : s.status === 'in_progress' ? 'Continue' : 'Start interview'}
              </button>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
