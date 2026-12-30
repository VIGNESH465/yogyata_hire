import { useCallback, useEffect, useState } from 'react';
import { Clock, Play, Send } from 'lucide-react';
import { assessmentService } from '../../services/assessmentService';
import type { AssignmentCandidateResponse } from '../../types/api';
import { useToast } from '../../context/ToastContext';
import { PageHeader } from '../../components/common/PageHeader';
import { LoadingState } from '../../components/common/LoadingState';
import { ErrorState } from '../../components/common/ErrorState';
import { EmptyState } from '../../components/common/EmptyState';
import { StatusBadge } from '../../components/common/StatusBadge';
import { formatDateTime } from '../../utils/format';

export function CandidateAssessmentsPage() {
  const { showToast } = useToast();
  const [assignments, setAssignments] = useState<AssignmentCandidateResponse[]>([]);
  const [active, setActive] = useState<AssignmentCandidateResponse | null>(null);
  const [selectedOpts, setSelectedOpts] = useState<Record<string, string[]>>({});
  const [textAns, setTextAns] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await assessmentService.listMyAssignments({ page_size: 50 });
      setAssignments(res.items);
    } catch (err) {
      setError((err as Error).message || 'Could not load assessments.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleStart = async (assignment: AssignmentCandidateResponse) => {
    try {
      const started = assignment.status === 'assigned'
        ? await assessmentService.startAssignment(assignment.id)
        : await assessmentService.getMyAssignment(assignment.id);
      setActive(started);
      setSelectedOpts({});
      setTextAns({});
      await load();
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  const handleSubmit = async () => {
    if (!active) return;
    setSubmitting(true);
    try {
      const answers = active.questions.map((q) =>
        q.question_type === 'short_answer'
          ? { question_id: q.id, text_answer: (textAns[q.id] ?? '').trim() || undefined }
          : { question_id: q.id, selected_options: selectedOpts[q.id] ?? [] },
      );
      await assessmentService.submitAssignment(active.id, answers);
      showToast('Assessment submitted', 'success');
      setActive(null);
      await load();
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingState label="Loading assessments..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  if (active) {
    return (
      <div className="space-y-6">
        <PageHeader
          title={active.title}
          subtitle={active.instructions ?? active.description ?? 'Answer all questions carefully before submitting.'}
          actions={
            <button type="button" onClick={() => setActive(null)} className="btn-secondary text-xs">
              Back to list
            </button>
          }
        />

        <div className="space-y-4">
          {active.questions.map((q, idx) => (
            <article key={q.id} className="yg-card space-y-3 p-6">
              <div className="flex items-start justify-between gap-2">
                <p className="font-bold text-brand-900">
                  {idx + 1}. {q.prompt}
                </p>
                <span className="shrink-0 rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-semibold text-brand-700">
                  {q.points} pts
                </span>
              </div>

              {q.question_type === 'short_answer' ? (
                <textarea
                  className="input min-h-24"
                  placeholder="Write your answer..."
                  value={textAns[q.id] ?? ''}
                  onChange={(e) => setTextAns((prev) => ({ ...prev, [q.id]: e.target.value }))}
                />
              ) : (
                <div className="space-y-2">
                  {(q.options ?? []).map((opt) => {
                    const checked = (selectedOpts[q.id] ?? []).includes(opt);
                    const isMulti = q.question_type === 'multiple_choice';
                    return (
                      <label key={opt} className="flex items-center gap-2.5 rounded-xl border border-brand-100 p-3 text-sm hover:bg-brand-50/50">
                        <input
                          type={isMulti ? 'checkbox' : 'radio'}
                          name={`q-${q.id}`}
                          checked={checked}
                          onChange={() => {
                            setSelectedOpts((prev) => {
                              const current = prev[q.id] ?? [];
                              if (isMulti) {
                                return {
                                  ...prev,
                                  [q.id]: checked ? current.filter((x) => x !== opt) : [...current, opt],
                                };
                              }
                              return { ...prev, [q.id]: [opt] };
                            });
                          }}
                        />
                        <span>{opt}</span>
                      </label>
                    );
                  })}
                </div>
              )}
            </article>
          ))}
        </div>

        <button type="button" disabled={submitting} onClick={handleSubmit} className="btn">
          <Send className="h-4 w-4" />
          {submitting ? 'Submitting…' : 'Submit assessment'}
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Assessments"
        subtitle="Structured quizzes and tests assigned to you. Answer keys are never exposed."
      />
      {assignments.length === 0 ? (
        <EmptyState title="No assessments assigned" description="Assigned assessments will appear here." />
      ) : (
        <div className="space-y-4">
          {assignments.map((a) => (
            <article key={a.id} className="yg-card flex flex-wrap items-center justify-between gap-4 p-6">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-display text-lg font-bold text-brand-900">{a.title}</h3>
                  <StatusBadge status={a.status} />
                </div>
                <p className="mt-1 text-xs text-brand-900/60">
                  {a.questions.length} question(s)
                  {a.duration_minutes ? ` · ${a.duration_minutes} mins` : ''}
                  {a.deadline ? ` · Due ${formatDateTime(a.deadline)}` : ''}
                </p>
                {(a.status === 'evaluated' || a.status === 'submitted') && a.total_score != null && (
                  <p className="mt-2 text-sm font-semibold text-brand-900">
                    Score: {a.total_score}/{a.max_score} ({a.percentage?.toFixed(1)}%)
                    {a.passed != null && (a.passed ? ' · Passed' : ' · Not passed')}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2">
                {a.deadline && <Clock className="h-4 w-4 text-brand-900/40" />}
                {(a.status === 'assigned' || a.status === 'in_progress') && (
                  <button type="button" onClick={() => handleStart(a)} className="btn py-2 text-xs">
                    <Play className="h-3.5 w-3.5" />
                    {a.status === 'in_progress' ? 'Continue' : 'Start assessment'}
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
