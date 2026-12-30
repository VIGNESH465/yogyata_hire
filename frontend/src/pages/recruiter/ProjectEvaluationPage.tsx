import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, ClipboardCheck, Download, Plus, Sparkles } from 'lucide-react';
import { jobService } from '../../services/jobService';
import { applicationService } from '../../services/applicationService';
import { projectService } from '../../services/projectService';
import { screeningService } from '../../services/screeningService';
import type {
  ApplicationResponse,
  JobResponse,
  ProjectAssignmentResponse,
  ProjectCandidateAssignmentResponse,
  ProjectEvaluationResponse,
  ScreeningConfigStatusResponse,
} from '../../types/api';
import { useToast } from '../../context/ToastContext';
import { PageHeader } from '../../components/common/PageHeader';
import { LoadingState } from '../../components/common/LoadingState';
import { ErrorState } from '../../components/common/ErrorState';
import { StatusBadge } from '../../components/common/StatusBadge';
import { ProgressBar } from '../../components/ui/ProgressBar';
import { formatDateTime } from '../../utils/format';

interface ManualDraft {
  summary: string;
  strengths: string;
  weaknesses: string;
  recommendations: string;
  scores: Record<string, string>;
  reasonings: Record<string, string>;
}

export function ProjectEvaluationPage() {
  const { showToast } = useToast();
  const [provider, setProvider] = useState<ScreeningConfigStatusResponse | null>(null);
  const [jobs, setJobs] = useState<JobResponse[]>([]);
  const [projects, setProjects] = useState<ProjectAssignmentResponse[]>([]);
  const [appsByJob, setAppsByJob] = useState<Record<string, ApplicationResponse[]>>({});
  const [subsByProject, setSubsByProject] = useState<Record<string, ProjectCandidateAssignmentResponse[]>>({});
  const [evalsBySub, setEvalsBySub] = useState<Record<string, ProjectEvaluationResponse[]>>({});
  const [assignApp, setAssignApp] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [manualOpenId, setManualOpenId] = useState<string | null>(null);
  const [manualDrafts, setManualDrafts] = useState<Record<string, ManualDraft>>({});
  const [newProj, setNewProj] = useState({ job_id: '', title: '', description: '', requirements: '' });
  const [aiForm, setAiForm] = useState({
    job_id: '',
    job_title: '',
    difficulty: 'intermediate' as 'entry' | 'intermediate' | 'senior',
    assign_to_shortlisted: true,
  });
  const [generating, setGenerating] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [statusRes, jRes, pRes] = await Promise.all([
        screeningService.getProviderStatus(),
        jobService.listMyJobs({ page_size: 50 }),
        projectService.listRecruiter({ page_size: 50 }),
      ]);
      setProvider(statusRes);
      setJobs(jRes.items);
      setProjects(pRes.items);
      if (jRes.items[0] && !newProj.job_id) {
        setNewProj((p) => ({ ...p, job_id: jRes.items[0].id }));
        setAiForm((p) => ({ ...p, job_id: jRes.items[0].id, job_title: jRes.items[0].title }));
      }

      const aMap: Record<string, ApplicationResponse[]> = {};
      await Promise.all(
        jRes.items.map(async (j) => {
          const apps = await applicationService.listJobApplicants(j.id, { screened_only: true, page_size: 50 }).catch(() => ({ items: [] }));
          aMap[j.id] = apps.items;
        }),
      );
      setAppsByJob(aMap);

      const sMap: Record<string, ProjectCandidateAssignmentResponse[]> = {};
      const eMap: Record<string, ProjectEvaluationResponse[]> = {};
      await Promise.all(
        pRes.items.map(async (proj) => {
          const subs = await projectService.listSubmissions(proj.id, { page_size: 50 }).catch(() => ({ items: [] }));
          sMap[proj.id] = subs.items;
          for (const ca of subs.items) {
            const sub = ca.submissions[0];
            if (sub) {
              const evs = await projectService.listEvaluations(sub.id).catch(() => ({ items: [] }));
              eMap[sub.id] = evs.items;
            }
          }
        }),
      );
      setSubsByProject(sMap);
      setEvalsBySub(eMap);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [newProj.job_id]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await projectService.create({
        job_id: newProj.job_id,
        title: newProj.title,
        description: newProj.description,
        requirements: newProj.requirements || undefined,
        evaluation_criteria: [
          { criterion: 'Code Structure & Quality', max_points: 50 },
          { criterion: 'Requirements Coverage', max_points: 50 },
        ],
        is_published: true,
      });
      setNewProj((p) => ({ ...p, title: '', description: '', requirements: '' }));
      showToast('Project created', 'success');
      await load();
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  const openManualForm = (subId: string, proj: ProjectAssignmentResponse) => {
    const criteria = proj.evaluation_criteria.length
      ? proj.evaluation_criteria
      : [{ criterion: 'Overall Quality', max_points: 100 }];
    setManualDrafts((prev) => {
      if (prev[subId]) return prev;
      const scores: Record<string, string> = {};
      const reasonings: Record<string, string> = {};
      criteria.forEach((c) => {
        scores[c.criterion] = String(Math.round(c.max_points * 0.7));
        reasonings[c.criterion] = '';
      });
      return {
        ...prev,
        [subId]: { summary: '', strengths: '', weaknesses: '', recommendations: '', scores, reasonings },
      };
    });
    setManualOpenId((curr) => (curr === subId ? null : subId));
  };

  const submitManualEval = async (subId: string, proj: ProjectAssignmentResponse) => {
    const draft = manualDrafts[subId];
    if (!draft) return;
    const criteria = proj.evaluation_criteria.length
      ? proj.evaluation_criteria
      : [{ criterion: 'Overall Quality', max_points: 100 }];
    const criteria_scores = criteria.map((c) => ({
      criterion: c.criterion,
      score: Number(draft.scores[c.criterion] ?? 0),
      max_points: c.max_points,
      reasoning: (draft.reasonings[c.criterion] ?? '').trim() || 'Reviewed manually by recruiter.',
    }));
    const totalScore = criteria_scores.reduce((acc, c) => acc + c.score, 0);
    const totalMax = criteria_scores.reduce((acc, c) => acc + c.max_points, 0);
    const overall_score = totalMax > 0 ? Math.round((totalScore / totalMax) * 10000) / 100 : 0;

    setBusyId(subId);
    try {
      await projectService.createManualEvaluation(subId, {
        overall_score,
        criteria_scores,
        strengths: draft.strengths.split('\n').map((s) => s.trim()).filter(Boolean),
        weaknesses: draft.weaknesses.split('\n').map((s) => s.trim()).filter(Boolean),
        recommendations: draft.recommendations.split('\n').map((s) => s.trim()).filter(Boolean),
        summary: draft.summary.trim() || 'Manual recruiter evaluation completed.',
      });
      showToast('Manual evaluation saved', 'success');
      setManualOpenId(null);
      await load();
    } catch (err) {
      showToast((err as Error).message || 'Could not save manual evaluation.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleAutoGenerateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiForm.job_id) return;
    setGenerating(true);
    try {
      const res = await projectService.autoGenerate({
        job_id: aiForm.job_id,
        job_title: aiForm.job_title.trim() || undefined,
        difficulty: aiForm.difficulty,
        assign_to_shortlisted: aiForm.assign_to_shortlisted,
      });
      showToast(
        'Project generated!',
        'success',
        `Created "${res.project.title}" via ${res.model_name}${res.assigned_count > 0 ? ` and assigned to ${res.assigned_count} shortlisted candidate(s)` : ''}.`,
      );
      await load();
    } catch (err) {
      showToast((err as Error).message || 'Could not auto-generate project.', 'error');
    } finally {
      setGenerating(false);
    }
  };

  if (loading) return <LoadingState label="Loading project evaluations..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Project Evaluation"
        subtitle="Enter a job title to automatically generate a project assignment and rubric with Gemini AI, or create manually below."
      />

      {provider && (
        <div
          className={`flex items-start gap-3 rounded-2xl border p-4 text-sm ${
            provider.configured
              ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
              : 'border-amber-200 bg-amber-50 text-amber-950'
          }`}
        >
          {provider.configured ? (
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
          ) : (
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          )}
          <div>
            <p className="font-bold">
              AI Provider: {provider.provider} ({provider.provider_type})
            </p>
            <p className="text-xs">{provider.message}</p>
          </div>
        </div>
      )}

      <form onSubmit={handleAutoGenerateProject} className="yg-card space-y-3 border-brand-200 bg-brand-50/40 p-6">
        <div className="flex items-center gap-2 text-sm font-bold text-brand-900">
          <Sparkles className="h-4 w-4 text-brand-600" />
          Auto-generate project assignment from Job Title (AI)
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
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
            placeholder="Job title (AI generates project brief & rubric)"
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
            {generating ? 'Generating with AI…' : 'Generate & Publish Project'}
          </button>
        </div>
      </form>

      <form onSubmit={handleCreate} className="yg-card space-y-3 p-6">
        <div className="grid gap-3 sm:grid-cols-3">
          <select required className="input" value={newProj.job_id} onChange={(e) => setNewProj({ ...newProj, job_id: e.target.value })}>
            {jobs.map((j) => <option key={j.id} value={j.id}>{j.title}</option>)}
          </select>
          <input required className="input sm:col-span-2" placeholder="Project title" value={newProj.title} onChange={(e) => setNewProj({ ...newProj, title: e.target.value })} />
        </div>
        <textarea required minLength={10} className="input min-h-20" placeholder="Project description..." value={newProj.description} onChange={(e) => setNewProj({ ...newProj, description: e.target.value })} />
        <input className="input" placeholder="Requirements (optional)" value={newProj.requirements} onChange={(e) => setNewProj({ ...newProj, requirements: e.target.value })} />
        <button type="submit" className="btn text-xs"><Plus className="h-4 w-4" /> Create Project</button>
      </form>

      <div className="space-y-5">
        {projects.map((proj) => {
          const jobApps = appsByJob[proj.job_id] ?? [];
          const subs = subsByProject[proj.id] ?? [];
          const criteria = proj.evaluation_criteria.length
            ? proj.evaluation_criteria
            : [{ criterion: 'Overall Quality', max_points: 100 }];

          return (
            <article key={proj.id} className="yg-card space-y-4 p-6">
              <div className="border-b border-brand-100 pb-3">
                <h3 className="font-display text-lg font-bold text-brand-900">{proj.title}</h3>
                <p className="text-xs text-brand-900/65">{proj.description}</p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select className="input w-64 text-xs" value={assignApp[proj.id] ?? ''} onChange={(e) => setAssignApp((p) => ({ ...p, [proj.id]: e.target.value }))}>
                  <option value="">Select applicant to assign…</option>
                  {jobApps.map((a) => <option key={a.id} value={a.id}>{a.candidate_name ?? a.candidate_email}</option>)}
                </select>
                <button
                  type="button"
                  className="btn py-1.5 text-xs"
                  onClick={async () => {
                    const appId = assignApp[proj.id];
                    if (!appId) return;
                    try {
                      await projectService.assign(proj.id, appId);
                      showToast('Project assigned', 'success');
                      await load();
                    } catch (err) {
                      showToast((err as Error).message, 'error');
                    }
                  }}
                >
                  Assign
                </button>
              </div>

              {subs.map((ca) => {
                const sub = ca.submissions[0];
                const evs = sub ? evalsBySub[sub.id] ?? [] : [];
                const latest = evs[0];
                const draft = sub ? manualDrafts[sub.id] : undefined;

                return (
                  <div key={ca.id} className="rounded-xl border border-brand-100 p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-bold text-brand-900">{ca.candidate_name ?? 'Candidate'}</p>
                        <p className="text-xs text-brand-900/60">
                          {sub ? (sub.original_filename ?? sub.repo_url ?? 'Submitted') : 'Not submitted yet'}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge status={ca.status} />
                        {sub?.original_filename && (
                          <button
                            type="button"
                            onClick={() => projectService.downloadSubmission(sub.id, sub.original_filename || 'project.zip')}
                            className="btn-secondary py-1.5 text-xs"
                          >
                            <Download className="h-3.5 w-3.5" /> ZIP
                          </button>
                        )}
                        {sub && (
                          <>
                            <button
                              type="button"
                              onClick={() => openManualForm(sub.id, proj)}
                              className="btn-secondary py-1.5 text-xs"
                            >
                              <ClipboardCheck className="h-3.5 w-3.5" /> Manual Evaluation
                            </button>
                            <button
                              type="button"
                              disabled={busyId === sub.id}
                              onClick={async () => {
                                setBusyId(sub.id);
                                try {
                                  await projectService.runAIEvaluation(sub.id);
                                  showToast('AI evaluation completed', 'success');
                                  await load();
                                } catch (err) {
                                  showToast((err as Error).message || 'AI evaluation failed.', 'error');
                                  await load();
                                } finally {
                                  setBusyId(null);
                                }
                              }}
                              className="btn py-1.5 text-xs"
                            >
                              <Sparkles className="h-3.5 w-3.5" />
                              {busyId === sub.id ? 'Evaluating…' : 'Run AI Evaluation'}
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {sub && manualOpenId === sub.id && draft && (
                      <div className="space-y-3 rounded-xl border border-brand-200 bg-brand-50/40 p-4 text-xs">
                        <p className="font-bold text-brand-900">Record Manual Recruiter Evaluation</p>
                        {criteria.map((c) => (
                          <div key={c.criterion} className="grid gap-2 sm:grid-cols-4">
                            <span className="font-semibold self-center">{c.criterion} (max {c.max_points})</span>
                            <input
                              type="number"
                              min={0}
                              max={c.max_points}
                              step="0.5"
                              className="input text-xs"
                              value={draft.scores[c.criterion] ?? '0'}
                              onChange={(e) =>
                                setManualDrafts((p) => ({
                                  ...p,
                                  [sub.id]: { ...draft, scores: { ...draft.scores, [c.criterion]: e.target.value } },
                                }))
                              }
                            />
                            <input
                              className="input text-xs sm:col-span-2"
                              placeholder="Reasoning..."
                              value={draft.reasonings[c.criterion] ?? ''}
                              onChange={(e) =>
                                setManualDrafts((p) => ({
                                  ...p,
                                  [sub.id]: { ...draft, reasonings: { ...draft.reasonings, [c.criterion]: e.target.value } },
                                }))
                              }
                            />
                          </div>
                        ))}
                        <textarea
                          className="input min-h-16 text-xs"
                          placeholder="Overall evaluation summary..."
                          value={draft.summary}
                          onChange={(e) => setManualDrafts((p) => ({ ...p, [sub.id]: { ...draft, summary: e.target.value } }))}
                        />
                        <div className="grid gap-2 sm:grid-cols-3">
                          <textarea className="input min-h-16 text-xs" placeholder="Strengths (one per line)" value={draft.strengths} onChange={(e) => setManualDrafts((p) => ({ ...p, [sub.id]: { ...draft, strengths: e.target.value } }))} />
                          <textarea className="input min-h-16 text-xs" placeholder="Weaknesses (one per line)" value={draft.weaknesses} onChange={(e) => setManualDrafts((p) => ({ ...p, [sub.id]: { ...draft, weaknesses: e.target.value } }))} />
                          <textarea className="input min-h-16 text-xs" placeholder="Recommendations (one per line)" value={draft.recommendations} onChange={(e) => setManualDrafts((p) => ({ ...p, [sub.id]: { ...draft, recommendations: e.target.value } }))} />
                        </div>
                        <button
                          type="button"
                          disabled={busyId === sub.id}
                          onClick={() => submitManualEval(sub.id, proj)}
                          className="btn py-1.5 text-xs"
                        >
                          Save Manual Evaluation
                        </button>
                      </div>
                    )}

                    {latest && (
                      <div className="space-y-3 border-t border-brand-100 pt-3">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <StatusBadge status={latest.status} />
                          <span className="font-semibold text-brand-700 uppercase">{latest.evaluation_source}</span>
                          <span className="text-brand-900/60">
                            {latest.provider}{latest.model_name ? ` (${latest.model_name})` : ''} · {formatDateTime(latest.created_at)}
                          </span>
                        </div>
                        {latest.status === 'failed' ? (
                          <p className="text-xs text-rose-700">{latest.error_message}</p>
                        ) : (
                          <>
                            <ProgressBar label="Overall Score" value={latest.overall_score ?? 0} showValue />
                            {latest.summary && <p className="text-xs text-brand-900/80">{latest.summary}</p>}
                            {latest.criteria_scores.length > 0 && (
                              <div className="grid gap-2 sm:grid-cols-2">
                                {latest.criteria_scores.map((c) => (
                                  <div key={c.criterion} className="rounded-lg bg-brand-50/40 p-3 text-xs">
                                    <p className="font-bold text-brand-900">{c.criterion}: {c.score}/{c.max_points}</p>
                                    <p className="mt-0.5 text-brand-900/70">{c.reasoning}</p>
                                  </div>
                                ))}
                              </div>
                            )}
                            <div className="grid gap-3 text-xs sm:grid-cols-3">
                              {latest.strengths.length > 0 && (
                                <div>
                                  <strong className="text-emerald-800">Strengths</strong>
                                  <ul className="mt-1 list-disc pl-4 text-brand-900/80">{latest.strengths.map((x, i) => <li key={i}>{x}</li>)}</ul>
                                </div>
                              )}
                              {latest.weaknesses.length > 0 && (
                                <div>
                                  <strong className="text-amber-800">Weaknesses</strong>
                                  <ul className="mt-1 list-disc pl-4 text-brand-900/80">{latest.weaknesses.map((x, i) => <li key={i}>{x}</li>)}</ul>
                                </div>
                              )}
                              {latest.recommendations.length > 0 && (
                                <div>
                                  <strong className="text-brand-800">Recommendations</strong>
                                  <ul className="mt-1 list-disc pl-4 text-brand-900/80">{latest.recommendations.map((x, i) => <li key={i}>{x}</li>)}</ul>
                                </div>
                              )}
                            </div>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </article>
          );
        })}
      </div>
    </div>
  );
}
