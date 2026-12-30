import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, ChevronDown, ChevronUp, Mic, Plus, Save } from 'lucide-react';
import { jobService } from '../../services/jobService';
import { applicationService } from '../../services/applicationService';
import { interviewService } from '../../services/interviewService';
import { screeningService } from '../../services/screeningService';
import type {
  ApplicationResponse,
  InterviewDifficulty,
  InterviewRecruiterResponse,
  JobResponse,
  ScreeningConfigStatusResponse,
} from '../../types/api';
import { useToast } from '../../context/ToastContext';
import { PageHeader } from '../../components/common/PageHeader';
import { LoadingState } from '../../components/common/LoadingState';
import { ErrorState } from '../../components/common/ErrorState';
import { StatusBadge } from '../../components/common/StatusBadge';
import { ProgressBar } from '../../components/ui/ProgressBar';

export function RecruiterInterviewsPage() {
  const { showToast } = useToast();
  const [provider, setProvider] = useState<ScreeningConfigStatusResponse | null>(null);
  const [jobs, setJobs] = useState<JobResponse[]>([]);
  const [jobId, setJobId] = useState('');
  const [applicants, setApplicants] = useState<ApplicationResponse[]>([]);
  const [sessions, setSessions] = useState<InterviewRecruiterResponse[]>([]);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [form, setForm] = useState({
    application_id: '',
    difficulty: 'intermediate' as InterviewDifficulty,
    focus_areas: '',
    question_count: '5',
    duration_minutes: '30',
  });
  const [creating, setCreating] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [statusRes, jRes, sRes] = await Promise.all([
        screeningService.getProviderStatus(),
        jobService.listMyJobs({ page_size: 50 }),
        interviewService.listRecruiter({ page_size: 50 }),
      ]);
      setProvider(statusRes);
      setJobs(jRes.items);
      setSessions(sRes.items);
      if (jRes.items[0] && !jobId) setJobId(jRes.items[0].id);
    } catch (err) {
      setError((err as Error).message || 'Could not load AI interviews.');
    } finally {
      setLoading(false);
    }
  }, [jobId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!jobId) {
      setApplicants([]);
      return;
    }
    applicationService.listJobApplicants(jobId, { page_size: 50 }).then((res) => {
      setApplicants(res.items);
      setForm((prev) => ({ ...prev, application_id: res.items[0]?.id ?? '' }));
    });
  }, [jobId]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.application_id) return;
    setCreating(true);
    try {
      await interviewService.create({
        application_id: form.application_id,
        difficulty: form.difficulty,
        focus_areas: form.focus_areas.split(',').map((s) => s.trim()).filter(Boolean),
        question_count: Number(form.question_count) || 5,
        duration_minutes: Number(form.duration_minutes) || 30,
      });
      showToast('AI interview created & assigned', 'success');
      setForm((prev) => ({ ...prev, focus_areas: '' }));
      await load();
    } catch (err) {
      showToast((err as Error).message || 'Could not create AI interview.', 'error');
    } finally {
      setCreating(false);
    }
  };

  if (loading) return <LoadingState label="Loading AI interviews..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const llmReady = Boolean(provider?.configured && (provider.provider === 'openai' || provider.provider === 'gemini'));

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Interviews"
        subtitle="Generate tailored interview questions using the configured LLM provider and review detailed rubric evaluations."
      />

      {provider && (
        <div
          className={`flex items-start gap-3 rounded-2xl border p-4 text-sm ${
            llmReady
              ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
              : 'border-amber-200 bg-amber-50 text-amber-950'
          }`}
        >
          {llmReady ? (
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
          ) : (
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          )}
          <div>
            <p className="font-bold">
              LLM Provider: {provider.provider} ({llmReady ? 'ready' : 'not ready for interviews'})
            </p>
            <p className="text-xs">
              {llmReady
                ? provider.message
                : 'AI Interviews require an external LLM provider (AI_PROVIDER=gemini or openai with a valid AI_API_KEY).'}
            </p>
          </div>
        </div>
      )}

      <form onSubmit={handleCreate} className="yg-card space-y-4 p-6">
        <h2 className="font-display text-lg font-bold text-brand-900">Assign AI interview</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <select className="input" value={jobId} onChange={(e) => setJobId(e.target.value)}>
            {jobs.map((j) => <option key={j.id} value={j.id}>{j.title}</option>)}
          </select>
          <select
            required
            className="input"
            value={form.application_id}
            onChange={(e) => setForm({ ...form, application_id: e.target.value })}
          >
            {applicants.length === 0 && <option value="">No applicants</option>}
            {applicants.map((a) => <option key={a.id} value={a.id}>{a.candidate_name ?? a.candidate_email}</option>)}
          </select>
          <select
            className="input"
            value={form.difficulty}
            onChange={(e) => setForm({ ...form, difficulty: e.target.value as InterviewDifficulty })}
          >
            <option value="entry">Entry</option>
            <option value="intermediate">Intermediate</option>
            <option value="senior">Senior</option>
          </select>
          <input
            type="number"
            min={2}
            max={10}
            className="input"
            placeholder="Questions (2-10)"
            value={form.question_count}
            onChange={(e) => setForm({ ...form, question_count: e.target.value })}
          />
        </div>
        <div className="flex flex-wrap gap-3">
          <input
            className="input flex-1"
            placeholder="Focus areas (comma-separated, e.g. React, SQL, System Design)"
            value={form.focus_areas}
            onChange={(e) => setForm({ ...form, focus_areas: e.target.value })}
          />
          <button type="submit" disabled={creating || !form.application_id} className="btn text-xs">
            <Plus className="h-4 w-4" />
            {creating ? 'Generating…' : 'Generate & Assign'}
          </button>
        </div>
      </form>

      <div className="space-y-4">
        {sessions.map((s) => {
          const isOpen = expandedId === s.id;
          return (
            <article key={s.id} className="yg-card space-y-4 p-6">
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-brand-100 pb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <Mic className="h-4 w-4 text-brand-600" />
                    <h3 className="font-display text-lg font-bold text-brand-900">
                      {s.candidate_name ?? s.candidate_email} — {s.job_title}
                    </h3>
                  </div>
                  <p className="text-xs text-brand-900/60">
                    {s.difficulty} · {s.question_count} questions · Provider: {s.provider}
                    {s.model_name ? ` (${s.model_name})` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={s.status} />
                  <button
                    type="button"
                    onClick={() => setExpandedId(isOpen ? null : s.id)}
                    className="btn-secondary py-1 text-xs"
                  >
                    {isOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                    {isOpen ? 'Hide Q&A' : 'View Q&A'}
                  </button>
                </div>
              </div>

              {s.error_message && <p className="text-xs text-rose-700">Last error: {s.error_message}</p>}

              {s.status === 'completed' && s.overall_score != null && (
                <div className="space-y-3">
                  <div className="grid gap-3 sm:grid-cols-3">
                    <ProgressBar label="Overall" value={s.overall_score} showValue />
                    <ProgressBar label="Technical" value={s.technical_score ?? 0} showValue />
                    <ProgressBar label="Relevance" value={s.relevance_score ?? 0} showValue />
                    <ProgressBar label="Explanation" value={s.explanation_score ?? 0} showValue />
                    <ProgressBar label="Problem Solving" value={s.problem_solving_score ?? 0} showValue />
                    <ProgressBar label="Communication" value={s.communication_score ?? 0} showValue />
                  </div>
                  {s.summary && <p className="text-sm text-brand-900/80">{s.summary}</p>}
                </div>
              )}

              {isOpen && (
                <div className="space-y-3 border-t border-brand-100 pt-3">
                  {s.questions.map((q, idx) => (
                    <div key={q.id} className="space-y-2 rounded-xl border border-brand-100 bg-brand-50/30 p-4 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-brand-900">Q{idx + 1} · {q.category}</span>
                        {q.score != null && <span className="rounded-full bg-brand-100 px-2 py-0.5 font-bold text-brand-800">{q.score}/100</span>}
                      </div>
                      <p className="font-semibold text-brand-900">{q.question_text}</p>
                      {q.expected_concepts.length > 0 && (
                        <p className="text-brand-900/60">
                          <strong>Rubric concepts:</strong> {q.expected_concepts.join(', ')}
                        </p>
                      )}
                      {q.candidate_answer ? (
                        <p className="rounded-lg bg-white p-2.5 text-brand-900/85">{q.candidate_answer}</p>
                      ) : (
                        <p className="italic text-brand-900/45">No answer submitted yet.</p>
                      )}
                      {q.feedback && <p className="text-brand-900/80"><strong>AI Feedback:</strong> {q.feedback}</p>}
                    </div>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 border-t border-brand-100 pt-3">
                <input
                  className="input flex-1 text-xs"
                  placeholder="Private recruiter notes..."
                  value={noteDrafts[s.id] ?? s.recruiter_notes ?? ''}
                  onChange={(e) => setNoteDrafts((p) => ({ ...p, [s.id]: e.target.value }))}
                />
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await interviewService.updateNotes(s.id, noteDrafts[s.id] ?? '');
                      showToast('Notes saved', 'success');
                      await load();
                    } catch (err) {
                      showToast((err as Error).message, 'error');
                    }
                  }}
                  className="btn-secondary py-1.5 text-xs"
                >
                  <Save className="h-3.5 w-3.5" /> Save note
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
