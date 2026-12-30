import { useCallback, useEffect, useState } from 'react';
import { Plus, Sparkles, Trash2 } from 'lucide-react';
import { jobService } from '../../services/jobService';
import { applicationService } from '../../services/applicationService';
import { assessmentService } from '../../services/assessmentService';
import type {
  ApplicationResponse,
  AssessmentRecruiterResponse,
  AssignmentRecruiterResponse,
  JobResponse,
  QuestionType,
} from '../../types/api';
import { useToast } from '../../context/ToastContext';
import { PageHeader } from '../../components/common/PageHeader';
import { LoadingState } from '../../components/common/LoadingState';
import { ErrorState } from '../../components/common/ErrorState';
import { StatusBadge } from '../../components/common/StatusBadge';

export function AssessmentManagementPage() {
  const { showToast } = useToast();
  const [jobs, setJobs] = useState<JobResponse[]>([]);
  const [assessments, setAssessments] = useState<AssessmentRecruiterResponse[]>([]);
  const [applicantsByJob, setApplicantsByJob] = useState<Record<string, ApplicationResponse[]>>({});
  const [resultsByAsm, setResultsByAsm] = useState<Record<string, AssignmentRecruiterResponse[]>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [newAsm, setNewAsm] = useState({ job_id: '', title: '', description: '', duration_minutes: '30', passing_score: '60' });
  const [aiForm, setAiForm] = useState({
    job_id: '',
    job_title: '',
    difficulty: 'intermediate' as 'entry' | 'intermediate' | 'senior',
    question_count: '5',
    assign_to_shortlisted: true,
  });
  const [generating, setGenerating] = useState(false);
  const [newQ, setNewQ] = useState<Record<string, { type: QuestionType; prompt: string; options: string; correct: string; points: string }>>({});
  const [assignApp, setAssignApp] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [jRes, aRes] = await Promise.all([
        jobService.listMyJobs({ page_size: 50 }),
        assessmentService.listRecruiter({ page_size: 50 }),
      ]);
      setJobs(jRes.items);
      setAssessments(aRes.items);
      if (jRes.items[0] && !newAsm.job_id) {
        setNewAsm((p) => ({ ...p, job_id: jRes.items[0].id }));
        setAiForm((p) => ({ ...p, job_id: jRes.items[0].id, job_title: jRes.items[0].title }));
      }

      const appsMap: Record<string, ApplicationResponse[]> = {};
      await Promise.all(
        jRes.items.map(async (j) => {
          const apps = await applicationService.listJobApplicants(j.id, { screened_only: true, page_size: 50 }).catch(() => ({ items: [] }));
          appsMap[j.id] = apps.items;
        }),
      );
      setApplicantsByJob(appsMap);

      const resMap: Record<string, AssignmentRecruiterResponse[]> = {};
      await Promise.all(
        aRes.items.map(async (a) => {
          const r = await assessmentService.listResults(a.id, { page_size: 50 }).catch(() => ({ items: [] }));
          resMap[a.id] = r.items;
        }),
      );
      setResultsByAsm(resMap);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [newAsm.job_id]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await assessmentService.create({
        job_id: newAsm.job_id,
        title: newAsm.title,
        description: newAsm.description || undefined,
        duration_minutes: Number(newAsm.duration_minutes) || 30,
        passing_score: Number(newAsm.passing_score) || 60,
        is_published: true,
      });
      setNewAsm((p) => ({ ...p, title: '', description: '' }));
      showToast('Assessment created', 'success');
      await load();
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  const handleAutoGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiForm.job_id) return;
    setGenerating(true);
    try {
      const res = await assessmentService.autoGenerate({
        job_id: aiForm.job_id,
        job_title: aiForm.job_title.trim() || undefined,
        difficulty: aiForm.difficulty,
        question_count: Number(aiForm.question_count) || 5,
        assign_to_shortlisted: aiForm.assign_to_shortlisted,
      });
      showToast(
        'Assessment generated!',
        'success',
        `Created ${res.assessment.questions.length} questions via ${res.model_name}${res.assigned_count > 0 ? ` and assigned to ${res.assigned_count} shortlisted candidate(s)` : ''}.`,
      );
      await load();
    } catch (err) {
      showToast((err as Error).message || 'Could not auto-generate assessment.', 'error');
    } finally {
      setGenerating(false);
    }
  };

  if (loading) return <LoadingState label="Loading assessments..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-6">
      <PageHeader title="Assessment Management" subtitle="Enter a job title to automatically generate quiz questions with Gemini AI, or create manually below." />

      <form onSubmit={handleAutoGenerate} className="yg-card space-y-3 border-brand-200 bg-brand-50/40 p-6">
        <div className="flex items-center gap-2 text-sm font-bold text-brand-900">
          <Sparkles className="h-4 w-4 text-brand-600" />
          Auto-generate assessment questions from Job Title (AI)
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <select
            required
            className="input"
            value={aiForm.job_id}
            onChange={(e) => {
              const selected = jobs.find((j) => j.id === e.target.value);
              setAiForm((p) => ({ ...p, job_id: e.target.value, job_title: selected?.title ?? p.job_title }));
            }}
          >
            {jobs.length === 0 && <option value="">Create a job first</option>}
            {jobs.map((j) => <option key={j.id} value={j.id}>{j.title}</option>)}
          </select>
          <input
            required
            className="input lg:col-span-2"
            placeholder="Job title (AI generates tailored questions)"
            value={aiForm.job_title}
            onChange={(e) => setAiForm((p) => ({ ...p, job_title: e.target.value }))}
          />
          <select
            className="input"
            value={aiForm.difficulty}
            onChange={(e) => setAiForm((p) => ({ ...p, difficulty: e.target.value as 'entry' | 'intermediate' | 'senior' }))}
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
            placeholder="Questions"
            value={aiForm.question_count}
            onChange={(e) => setAiForm((p) => ({ ...p, question_count: e.target.value }))}
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="flex items-center gap-2 text-xs font-medium text-brand-900/80">
            <input
              type="checkbox"
              checked={aiForm.assign_to_shortlisted}
              onChange={(e) => setAiForm((p) => ({ ...p, assign_to_shortlisted: e.target.checked }))}
            />
            Automatically assign to AI-shortlisted candidates for this job
          </label>
          <button type="submit" disabled={generating || !aiForm.job_id} className="btn text-xs">
            <Sparkles className="h-4 w-4" />
            {generating ? 'Generating with AI…' : 'Generate & Publish'}
          </button>
        </div>
      </form>

      <form onSubmit={handleCreate} className="yg-card grid gap-3 p-6 sm:grid-cols-2 lg:grid-cols-5">
        <select required className="input" value={newAsm.job_id} onChange={(e) => setNewAsm({ ...newAsm, job_id: e.target.value })}>
          {jobs.map((j) => <option key={j.id} value={j.id}>{j.title}</option>)}
        </select>
        <input required className="input lg:col-span-2" placeholder="Assessment title" value={newAsm.title} onChange={(e) => setNewAsm({ ...newAsm, title: e.target.value })} />
        <input type="number" min={1} className="input" placeholder="Duration (min)" value={newAsm.duration_minutes} onChange={(e) => setNewAsm({ ...newAsm, duration_minutes: e.target.value })} />
        <button type="submit" className="btn text-xs"><Plus className="h-4 w-4" /> Create</button>
      </form>

      <div className="space-y-5">
        {assessments.map((asm) => {
          const qForm = newQ[asm.id] ?? { type: 'single_choice', prompt: '', options: '', correct: '', points: '1' };
          const jobApps = applicantsByJob[asm.job_id] ?? [];
          const results = resultsByAsm[asm.id] ?? [];
          return (
            <article key={asm.id} className="yg-card space-y-4 p-6">
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-brand-100 pb-3">
                <div>
                  <h3 className="font-display text-lg font-bold text-brand-900">{asm.title}</h3>
                  <p className="text-xs text-brand-900/60">
                    {asm.questions.length} questions · Pass {asm.passing_score}% · {asm.duration_minutes ?? '—'} mins
                  </p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await assessmentService.remove(asm.id);
                      await load();
                    } catch (err) {
                      showToast((err as Error).message, 'error');
                    }
                  }}
                  className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-2 text-xs">
                {asm.questions.map((q, idx) => (
                  <div key={q.id} className="flex items-center justify-between rounded-lg bg-brand-50/40 px-3 py-2">
                    <span><strong>Q{idx + 1} ({q.question_type}):</strong> {q.prompt} ({q.points} pts)</span>
                  </div>
                ))}
              </div>

              {/* Add Question */}
              <div className="grid gap-2 border-t border-brand-100 pt-3 sm:grid-cols-2 lg:grid-cols-6">
                <select className="input text-xs" value={qForm.type} onChange={(e) => setNewQ((p) => ({ ...p, [asm.id]: { ...qForm, type: e.target.value as QuestionType } }))}>
                  <option value="single_choice">Single Choice</option>
                  <option value="multiple_choice">Multiple Choice</option>
                  <option value="true_false">True / False</option>
                  <option value="short_answer">Short Answer</option>
                </select>
                <input className="input text-xs lg:col-span-2" placeholder="Question prompt" value={qForm.prompt} onChange={(e) => setNewQ((p) => ({ ...p, [asm.id]: { ...qForm, prompt: e.target.value } }))} />
                {qForm.type !== 'short_answer' && qForm.type !== 'true_false' && (
                  <input className="input text-xs" placeholder="Options (comma-sep)" value={qForm.options} onChange={(e) => setNewQ((p) => ({ ...p, [asm.id]: { ...qForm, options: e.target.value } }))} />
                )}
                <input className="input text-xs" placeholder={qForm.type === 'true_false' ? 'true or false' : 'Correct answer(s)'} value={qForm.correct} onChange={(e) => setNewQ((p) => ({ ...p, [asm.id]: { ...qForm, correct: e.target.value } }))} />
                <button
                  type="button"
                  className="btn-secondary text-xs"
                  onClick={async () => {
                    try {
                      await assessmentService.addQuestion(asm.id, {
                        question_type: qForm.type,
                        prompt: qForm.prompt,
                        options: qForm.type === 'single_choice' || qForm.type === 'multiple_choice'
                          ? qForm.options.split(',').map((s) => s.trim()).filter(Boolean)
                          : undefined,
                        correct_answers: qForm.correct
                          ? qForm.correct.split(',').map((s) => s.trim()).filter(Boolean)
                          : undefined,
                        points: Number(qForm.points) || 1,
                        order_index: asm.questions.length,
                      });
                      setNewQ((p) => ({ ...p, [asm.id]: { ...qForm, prompt: '', options: '', correct: '' } }));
                      showToast('Question added', 'success');
                      await load();
                    } catch (err) {
                      showToast((err as Error).message, 'error');
                    }
                  }}
                >
                  Add Question
                </button>
              </div>

              {/* Assign */}
              <div className="flex flex-wrap items-center gap-2 border-t border-brand-100 pt-3">
                <select className="input w-64 text-xs" value={assignApp[asm.id] ?? ''} onChange={(e) => setAssignApp((p) => ({ ...p, [asm.id]: e.target.value }))}>
                  <option value="">Select applicant to assign…</option>
                  {jobApps.map((a) => <option key={a.id} value={a.id}>{a.candidate_name ?? a.candidate_email}</option>)}
                </select>
                <button
                  type="button"
                  className="btn py-1.5 text-xs"
                  onClick={async () => {
                    const appId = assignApp[asm.id];
                    if (!appId) return;
                    try {
                      await assessmentService.assign(asm.id, appId);
                      showToast('Assessment assigned', 'success');
                      await load();
                    } catch (err) {
                      showToast((err as Error).message, 'error');
                    }
                  }}
                >
                  Assign
                </button>
              </div>

              {results.length > 0 && (
                <div className="border-t border-brand-100 pt-3 text-xs">
                  <p className="font-bold text-brand-900 mb-1.5">Candidate results</p>
                  <ul className="space-y-1.5">
                    {results.map((r) => (
                      <li key={r.id} className="flex flex-wrap items-center justify-between rounded-lg bg-slate-50 px-3 py-2">
                        <span><strong>{r.candidate_name ?? r.candidate_email}</strong></span>
                        <span className="flex items-center gap-2">
                          <StatusBadge status={r.status} />
                          {r.total_score != null && <span>{r.total_score}/{r.max_score} ({r.percentage?.toFixed(1)}%)</span>}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
