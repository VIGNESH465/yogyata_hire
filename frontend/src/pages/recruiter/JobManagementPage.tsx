import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Pencil, Trash2, Sparkles, Users } from 'lucide-react';
import { jobService } from '../../services/jobService';
import { applicationService } from '../../services/applicationService';
import { hiringService } from '../../services/hiringService';
import { screeningService } from '../../services/screeningService';
import { assessmentService } from '../../services/assessmentService';
import { projectService } from '../../services/projectService';
import type { ApplicationResponse, JobResponse, JobStatusApi } from '../../types/api';
import { useToast } from '../../context/ToastContext';
import { PageHeader } from '../../components/common/PageHeader';
import { LoadingState } from '../../components/common/LoadingState';
import { ErrorState } from '../../components/common/ErrorState';
import { EmptyState } from '../../components/common/EmptyState';
import { StatusBadge } from '../../components/common/StatusBadge';
import { formatDate } from '../../utils/format';

interface CandidateMarkRow {
  app: ApplicationResponse;
  screeningMark: number | null;
  assessmentMark: number | null;
  projectMark: number | null;
}

interface JobBundle {
  job: JobResponse;
  totalApplied: number;
  rows: CandidateMarkRow[];
  assessmentCount: number;
  projectCount: number;
}

function formatMark(value: number | null, suffix = '/100'): string {
  if (value == null || Number.isNaN(value)) return '—';
  return `${Math.round(value * 10) / 10}${suffix}`;
}

export function JobManagementPage() {
  const { showToast } = useToast();
  const [bundles, setBundles] = useState<JobBundle[]>([]);
  const [statusFilter, setStatusFilter] = useState<JobStatusApi | ''>('');
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await jobService.listMyJobs({
        status: statusFilter || undefined,
        page_size: 50,
      });

      const built = await Promise.all(
        res.items.map(async (job): Promise<JobBundle> => {
          const [summary, screenedRes, screenRes, asmRes, projRes] = await Promise.all([
            hiringService.getPipelineSummary(job.id).catch(() => null),
            applicationService.listJobApplicants(job.id, { screened_only: true, page_size: 50 }).catch(() => ({ items: [] as ApplicationResponse[] })),
            screeningService.listJobScreenings(job.id, { page_size: 100 }).catch(() => ({ items: [] })),
            assessmentService.listRecruiter({ job_id: job.id, page_size: 20 }).catch(() => ({ items: [] })),
            projectService.listRecruiter({ job_id: job.id, page_size: 20 }).catch(() => ({ items: [] })),
          ]);

          const screeningByApp = new Map<string, number | null>();
          for (const s of screenRes.items) {
            if (s.status === 'completed' && !screeningByApp.has(s.application_id)) {
              screeningByApp.set(s.application_id, s.overall_score ?? null);
            }
          }

          const assessmentByApp = new Map<string, number | null>();
          await Promise.all(
            asmRes.items.map(async (asm) => {
              const results = await assessmentService.listResults(asm.id, { page_size: 50 }).catch(() => ({ items: [] }));
              for (const r of results.items) {
                if (r.percentage != null) {
                  const prev = assessmentByApp.get(r.application_id);
                  if (prev == null || r.percentage > prev) {
                    assessmentByApp.set(r.application_id, r.percentage);
                  }
                }
              }
            }),
          );

          const projectByApp = new Map<string, number | null>();
          await Promise.all(
            projRes.items.map(async (proj) => {
              const subs = await projectService.listSubmissions(proj.id, { page_size: 50 }).catch(() => ({ items: [] }));
              for (const ca of subs.items) {
                const sub = ca.submissions[0];
                if (!sub) continue;
                const evals = await projectService.listEvaluations(sub.id, { page_size: 10 }).catch(() => ({ items: [] }));
                const completed = evals.items.find((e) => e.status === 'completed' && e.overall_score != null);
                if (completed?.overall_score != null) {
                  const prev = projectByApp.get(ca.application_id);
                  if (prev == null || completed.overall_score > prev) {
                    projectByApp.set(ca.application_id, completed.overall_score);
                  }
                }
              }
            }),
          );

          const rows: CandidateMarkRow[] = screenedRes.items.map((app) => ({
            app,
            screeningMark: screeningByApp.get(app.id) ?? null,
            assessmentMark: assessmentByApp.get(app.id) ?? null,
            projectMark: projectByApp.get(app.id) ?? null,
          }));

          return {
            job,
            totalApplied: summary?.total_applications ?? rows.length,
            rows,
            assessmentCount: asmRes.items.length,
            projectCount: projRes.items.length,
          };
        }),
      );

      setBundles(built);
    } catch (err) {
      setError((err as Error).message || 'Could not load your jobs.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  const runAction = async (jobId: string, action: 'publish' | 'close' | 'archive' | 'delete') => {
    setBusyKey(`${jobId}-${action}`);
    try {
      if (action === 'publish') await jobService.publishJob(jobId);
      else if (action === 'close') await jobService.closeJob(jobId);
      else if (action === 'archive') await jobService.archiveJob(jobId);
      else await jobService.deleteJob(jobId);
      showToast(`Job ${action === 'delete' ? 'deleted' : `${action}ed`}`, 'success');
      await load();
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setBusyKey(null);
    }
  };

  const handleAutoGenAssessment = async (job: JobResponse) => {
    setBusyKey(`${job.id}-gen-asm`);
    try {
      const res = await assessmentService.autoGenerate({
        job_id: job.id,
        job_title: job.title,
        question_count: 5,
        difficulty: 'intermediate',
        assign_to_shortlisted: true,
      });
      showToast(
        'Assessment generated',
        'success',
        `Created ${res.assessment.questions.length} questions for ${job.title}${res.assigned_count > 0 ? ` and assigned to ${res.assigned_count} candidate(s)` : ''}.`,
      );
      await load();
    } catch (err) {
      showToast((err as Error).message || 'Could not generate assessment.', 'error');
    } finally {
      setBusyKey(null);
    }
  };

  const handleAutoGenProject = async (job: JobResponse) => {
    setBusyKey(`${job.id}-gen-proj`);
    try {
      const res = await projectService.autoGenerate({
        job_id: job.id,
        job_title: job.title,
        difficulty: 'intermediate',
        assign_to_shortlisted: true,
      });
      showToast(
        'Project generated',
        'success',
        `Created "${res.project.title}"${res.assigned_count > 0 ? ` and assigned to ${res.assigned_count} candidate(s)` : ''}.`,
      );
      await load();
    } catch (err) {
      showToast((err as Error).message || 'Could not generate project.', 'error');
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Jobs"
        subtitle="Track AI-selected candidate marks (AI Screening, Assessment, and Project Evaluation) for each posted job."
        actions={
          <Link to="/recruiter/jobs/create" className="btn text-xs">
            <Plus className="h-4 w-4" />
            Post Job
          </Link>
        }
      />

      <div className="flex flex-wrap items-center gap-3">
        <select
          className="input w-48"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as JobStatusApi | '')}
        >
          <option value="">All statuses</option>
          <option value="draft">Draft</option>
          <option value="published">Published</option>
          <option value="closed">Closed</option>
          <option value="archived">Archived</option>
        </select>
      </div>

      {loading ? (
        <LoadingState label="Loading jobs and candidate marks..." />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : bundles.length === 0 ? (
        <EmptyState
          title="No jobs posted yet"
          description="Post your first job to automatically screen resumes and view candidate marks here."
          action={<Link to="/recruiter/jobs/create" className="btn">Post Job</Link>}
        />
      ) : (
        <div className="space-y-6">
          {bundles.map(({ job, totalApplied, rows, assessmentCount, projectCount }) => (
            <article key={job.id} className="yg-card space-y-4 p-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-brand-100 pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-xl font-bold text-brand-900">{job.title}</h2>
                    <StatusBadge status={job.status} />
                  </div>
                  <p className="mt-1 text-xs text-brand-900/60">
                    {job.location}{job.is_remote ? ' · Remote' : ''} · {job.employment_type.replace('_', ' ')}
                    {job.application_deadline ? ` · Deadline ${formatDate(job.application_deadline)}` : ''}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs font-semibold">
                    <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-3 py-1 text-brand-800">
                      <Users className="h-3.5 w-3.5" /> Applied: {totalApplied}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-emerald-800">
                      <Sparkles className="h-3.5 w-3.5" /> AI Selected: {rows.length}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={busyKey === `${job.id}-gen-asm`}
                    onClick={() => handleAutoGenAssessment(job)}
                    className="btn-secondary py-1.5 text-xs"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    {busyKey === `${job.id}-gen-asm`
                      ? 'Generating…'
                      : assessmentCount > 0
                        ? `AI Assessment (${assessmentCount})`
                        : 'AI Generate Assessment'}
                  </button>
                  <button
                    type="button"
                    disabled={busyKey === `${job.id}-gen-proj`}
                    onClick={() => handleAutoGenProject(job)}
                    className="btn-secondary py-1.5 text-xs"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    {busyKey === `${job.id}-gen-proj`
                      ? 'Generating…'
                      : projectCount > 0
                        ? `AI Project (${projectCount})`
                        : 'AI Generate Project'}
                  </button>
                  <Link to={`/recruiter/jobs/${job.id}/edit`} className="btn-secondary py-1.5 text-xs">
                    <Pencil className="h-3.5 w-3.5" /> Edit
                  </Link>
                  {job.status === 'draft' && (
                    <button type="button" disabled={busyKey === `${job.id}-publish`} onClick={() => runAction(job.id, 'publish')} className="btn py-1.5 text-xs">
                      Publish
                    </button>
                  )}
                  {job.status === 'published' && (
                    <button type="button" disabled={busyKey === `${job.id}-close`} onClick={() => runAction(job.id, 'close')} className="btn-secondary py-1.5 text-xs">
                      Close
                    </button>
                  )}
                  {job.status !== 'archived' && (
                    <button type="button" disabled={busyKey === `${job.id}-archive`} onClick={() => runAction(job.id, 'archive')} className="btn-secondary py-1.5 text-xs">
                      Archive
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busyKey === `${job.id}-delete`}
                    onClick={() => runAction(job.id, 'delete')}
                    aria-label="Delete job"
                    className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Candidate Performance Marks Table */}
              {rows.length === 0 ? (
                <p className="rounded-xl bg-brand-50/40 px-4 py-3 text-sm text-brand-900/65">
                  {totalApplied > 0
                    ? `${totalApplied} candidate(s) have applied. Performance marks will appear here once AI resume screening selects them.`
                    : 'No candidates selected by AI screening yet.'}
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[600px] text-left text-sm">
                    <thead>
                      <tr className="border-b border-brand-100 text-xs font-bold uppercase tracking-wider text-brand-900/55">
                        <th className="py-2.5 pr-4">Candidate</th>
                        <th className="px-3 py-2.5">AI Screening Mark</th>
                        <th className="px-3 py-2.5">Assessment Mark</th>
                        <th className="px-3 py-2.5">Project Evaluation Mark</th>
                        <th className="px-3 py-2.5">Status</th>
                        <th className="py-2.5 pl-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-brand-100/70">
                      {rows.map(({ app, screeningMark, assessmentMark, projectMark }) => (
                        <tr key={app.id} className="hover:bg-brand-50/30">
                          <td className="py-3 pr-4">
                            <p className="font-semibold text-brand-900">{app.candidate_name ?? 'Candidate'}</p>
                            <p className="text-xs text-brand-900/55">{app.candidate_email ?? ''}</p>
                          </td>
                          <td className="px-3 py-3 font-bold text-brand-900">{formatMark(screeningMark, '/100')}</td>
                          <td className="px-3 py-3 font-bold text-brand-900">{formatMark(assessmentMark, '%')}</td>
                          <td className="px-3 py-3 font-bold text-brand-900">{formatMark(projectMark, '/100')}</td>
                          <td className="px-3 py-3"><StatusBadge status={app.status} /></td>
                          <td className="py-3 pl-3 text-right">
                            <Link to={`/recruiter/candidates/${app.id}`} className="btn-secondary py-1.5 text-xs">
                              Review &amp; Offer
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
