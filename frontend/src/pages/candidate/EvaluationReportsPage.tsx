import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ClipboardList, Upload, CheckCircle2, Gift, Sparkles } from 'lucide-react';
import { applicationService } from '../../services/applicationService';
import { assessmentService } from '../../services/assessmentService';
import { projectService } from '../../services/projectService';
import { screeningService } from '../../services/screeningService';
import { offerService } from '../../services/offerService';
import type {
  ApplicationResponse,
  AssignmentCandidateResponse,
  CandidateScreeningResponse,
  OfferResponse,
  ProjectCandidateAssignmentResponse,
  ProjectEvaluationResponse,
} from '../../types/api';
import { PageHeader } from '../../components/common/PageHeader';
import { LoadingState } from '../../components/common/LoadingState';
import { ErrorState } from '../../components/common/ErrorState';
import { EmptyState } from '../../components/common/EmptyState';
import { StatusBadge } from '../../components/common/StatusBadge';
import { ProgressBar } from '../../components/ui/ProgressBar';
import { formatDateTime } from '../../utils/format';

interface JobProgressCard {
  app: ApplicationResponse;
  screening: CandidateScreeningResponse | null;
  assessment: AssignmentCandidateResponse | null;
  project: ProjectCandidateAssignmentResponse | null;
  projectEval: ProjectEvaluationResponse | null;
  offer: OfferResponse | null;
}

export function EvaluationReportsPage() {
  const [cards, setCards] = useState<JobProgressCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [appsRes, asmRes, projRes, offRes] = await Promise.all([
        applicationService.listMyApplications({ page_size: 50 }),
        assessmentService.listMyAssignments({ page_size: 50 }),
        projectService.listMyAssignments({ page_size: 50 }),
        offerService.listMyOffers({ page_size: 50 }),
      ]);

      const projEvalMap = new Map<string, ProjectEvaluationResponse>();
      await Promise.all(
        projRes.items.map(async (proj) => {
          const sub = proj.submissions[0];
          if (!sub) return;
          try {
            const evals = await projectService.listEvaluations(sub.id);
            const completed = evals.items.find((e) => e.status === 'completed');
            if (completed) projEvalMap.set(proj.id, completed);
          } catch {
            // ignore missing evaluations
          }
        }),
      );

      const built = await Promise.all(
        appsRes.items.map(async (app): Promise<JobProgressCard> => {
          const scr = await screeningService.getMyApplicationScreenings(app.id).catch(() => ({ items: [] }));
          const assessment = asmRes.items.find((a) => a.application_id === app.id) ?? null;
          const project = projRes.items.find((p) => p.application_id === app.id) ?? null;
          const projectEval = project ? projEvalMap.get(project.id) ?? null : null;
          const offer = offRes.items.find((o) => o.application_id === app.id) ?? null;
          return {
            app,
            screening: scr.items[0] ?? null,
            assessment,
            project,
            projectEval,
            offer,
          };
        }),
      );

      setCards(built);
    } catch (err) {
      setError((err as Error).message || 'Could not load your jobs.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) return <LoadingState label="Loading your hiring progress..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Jobs"
        subtitle="Track your complete hiring progress for each job: AI screening, assessments, project submissions, evaluation marks, and offers."
      />

      {cards.length === 0 ? (
        <EmptyState
          title="No active jobs yet"
          description="Apply to an opportunity to track your assessments, project submissions, marks, and offers here."
          action={<Link to="/candidate/jobs" className="btn">Browse Opportunities</Link>}
        />
      ) : (
        <div className="space-y-5">
          {cards.map(({ app, screening, assessment, project, projectEval, offer }) => (
            <article key={app.id} className="yg-card space-y-5 p-6">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-brand-100 pb-4">
                <div>
                  <h2 className="font-display text-xl font-bold text-brand-900">{app.job_title ?? 'Job'}</h2>
                  <p className="text-xs text-brand-900/60">
                    {app.company_name ?? 'Employer'} · Applied {formatDateTime(app.applied_at)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={app.status} />
                  <Link to={`/candidate/applications/${app.id}`} className="btn-secondary py-1.5 text-xs">
                    Application Details
                  </Link>
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-3">
                {/* 1. AI Resume Screening */}
                <div className="rounded-xl border border-brand-100 bg-brand-50/30 p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase text-brand-800">
                      <Sparkles className="h-3.5 w-3.5" /> AI Screening
                    </span>
                    <StatusBadge status={screening ? 'completed' : 'pending'} />
                  </div>
                  {screening ? (
                    <div className="space-y-1 text-xs text-brand-900/80">
                      <p className="font-medium text-emerald-800 flex items-center gap-1">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Evaluated
                      </p>
                      <p><strong>Matched:</strong> {screening.matching_skills.join(', ') || '—'}</p>
                      {screening.missing_skills.length > 0 && (
                        <p><strong>Missing:</strong> {screening.missing_skills.join(', ')}</p>
                      )}
                    </div>
                  ) : (
                    <p className="text-xs text-brand-900/60">
                      Waiting for AI evaluation. You can update your resume in Application Details.
                    </p>
                  )}
                </div>

                {/* 2. Assessment */}
                <div className="rounded-xl border border-brand-100 bg-brand-50/30 p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase text-brand-800">
                      <ClipboardList className="h-3.5 w-3.5" /> Assessment
                    </span>
                    {assessment && <StatusBadge status={assessment.status} />}
                  </div>
                  {!assessment ? (
                    <p className="text-xs text-brand-900/60">Not assigned yet.</p>
                  ) : (
                    <div className="space-y-2 text-xs">
                      <p className="font-semibold text-brand-900">{assessment.title}</p>
                      {assessment.percentage != null ? (
                        <ProgressBar label="Assessment Mark" value={assessment.percentage} showValue />
                      ) : (
                        <Link to="/candidate/assessments" className="btn py-1.5 text-xs">
                          {assessment.status === 'in_progress' ? 'Continue Assessment' : 'Start Assessment'}
                        </Link>
                      )}
                    </div>
                  )}
                </div>

                {/* 3. Project Submission & Evaluation Mark */}
                <div className="rounded-xl border border-brand-100 bg-brand-50/30 p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase text-brand-800">
                      <Upload className="h-3.5 w-3.5" /> Project &amp; Mark
                    </span>
                    {project && <StatusBadge status={projectEval ? 'evaluated' : project.status} />}
                  </div>
                  {!project ? (
                    <p className="text-xs text-brand-900/60">Not assigned yet.</p>
                  ) : (
                    <div className="space-y-2 text-xs">
                      <p className="font-semibold text-brand-900">{project.project_title}</p>
                      {projectEval?.overall_score != null ? (
                        <>
                          <ProgressBar label="Evaluation Mark" value={projectEval.overall_score} showValue />
                          {projectEval.summary && (
                            <p className="text-brand-900/75 line-clamp-3">{projectEval.summary}</p>
                          )}
                        </>
                      ) : project.submissions.length > 0 ? (
                        <p className="text-brand-900/65">Submitted — awaiting evaluation marks.</p>
                      ) : (
                        <Link to="/candidate/submissions" className="btn py-1.5 text-xs">
                          Upload Project ZIP
                        </Link>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {offer && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/60 px-4 py-3 text-sm">
                  <div className="flex items-center gap-2 font-semibold text-emerald-900">
                    <Gift className="h-4 w-4 text-emerald-600" />
                    Offer received for {offer.job_title}
                  </div>
                  <Link to="/candidate/offers" className="btn py-1.5 text-xs">
                    View Offer
                  </Link>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
