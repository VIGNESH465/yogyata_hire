import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Briefcase, FileText, ClipboardList, Gift, Upload } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { applicationService } from '../../services/applicationService';
import { assessmentService } from '../../services/assessmentService';
import { projectService } from '../../services/projectService';
import { offerService } from '../../services/offerService';
import type {
  ApplicationResponse,
  AssignmentCandidateResponse,
  OfferResponse,
  ProjectCandidateAssignmentResponse,
} from '../../types/api';
import { PageHeader } from '../../components/common/PageHeader';
import { StatCard } from '../../components/common/StatCard';
import { StatusBadge } from '../../components/common/StatusBadge';
import { LoadingState } from '../../components/common/LoadingState';
import { ErrorState } from '../../components/common/ErrorState';
import { formatDate } from '../../utils/format';

export function CandidateDashboardPage() {
  const { user } = useAuth();
  const [apps, setApps] = useState<ApplicationResponse[]>([]);
  const [assessments, setAssessments] = useState<AssignmentCandidateResponse[]>([]);
  const [projects, setProjects] = useState<ProjectCandidateAssignmentResponse[]>([]);
  const [offers, setOffers] = useState<OfferResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [a, asm, proj, off] = await Promise.all([
        applicationService.listMyApplications({ page_size: 20 }),
        assessmentService.listMyAssignments({ page_size: 20 }),
        projectService.listMyAssignments({ page_size: 20 }),
        offerService.listMyOffers({ page_size: 20 }),
      ]);
      setApps(a.items);
      setAssessments(asm.items);
      setProjects(proj.items);
      setOffers(off.items);
    } catch (err) {
      setError((err as Error).message || 'Could not load dashboard data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) return <LoadingState label="Loading your dashboard..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome, ${user?.name ?? 'Candidate'}`}
        subtitle="Browse opportunities, update your resume, and check your marks and offers in My Jobs."
        actions={
          <Link to="/candidate/jobs" className="btn text-xs">
            <Briefcase className="h-4 w-4" />
            Opportunities
          </Link>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Applications" value={apps.length} icon={FileText} />
        <StatCard label="Assessments" value={assessments.length} icon={ClipboardList} />
        <StatCard label="Projects" value={projects.length} icon={Upload} />
        <StatCard label="Offers" value={offers.length} icon={Gift} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="yg-card p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-brand-900">Recent applications</h2>
            <Link to="/candidate/applications" className="link text-xs">View all</Link>
          </div>
          {apps.length === 0 ? (
            <p className="text-sm text-brand-900/60">No applications yet. Browse Opportunities to apply.</p>
          ) : (
            <ul className="divide-y divide-brand-100">
              {apps.slice(0, 5).map((app) => (
                <li key={app.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                  <div className="min-w-0">
                    <Link to={`/candidate/applications/${app.id}`} className="font-bold text-brand-900 hover:text-brand-600">
                      {app.job_title ?? 'Job'}
                    </Link>
                    <p className="text-xs text-brand-900/60">
                      {app.company_name ?? 'Company'} · Applied {formatDate(app.applied_at)}
                    </p>
                  </div>
                  <StatusBadge status={app.status} />
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="yg-card p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-brand-900">Action items</h2>
            <Link to="/candidate/evaluations" className="link text-xs">Open My Jobs</Link>
          </div>
          <div className="space-y-2.5 text-sm">
            {assessments.filter((a) => a.status === 'assigned' || a.status === 'in_progress').map((a) => (
              <Link key={a.id} to="/candidate/assessments" className="flex items-center justify-between rounded-xl border border-brand-100 p-3 hover:bg-brand-50">
                <span className="font-semibold text-brand-900">Assessment: {a.title}</span>
                <StatusBadge status={a.status} />
              </Link>
            ))}
            {projects.filter((p) => p.status === 'assigned').map((p) => (
              <Link key={p.id} to="/candidate/submissions" className="flex items-center justify-between rounded-xl border border-brand-100 p-3 hover:bg-brand-50">
                <span className="font-semibold text-brand-900">Project: {p.project_title}</span>
                <StatusBadge status={p.status} />
              </Link>
            ))}
            {offers.filter((o) => o.status === 'sent').map((o) => (
              <Link key={o.id} to="/candidate/offers" className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50/40 p-3 hover:bg-emerald-50">
                <span className="font-semibold text-emerald-900">Offer: {o.job_title}</span>
                <StatusBadge status={o.status} />
              </Link>
            ))}
            {assessments.every((a) => a.status !== 'assigned' && a.status !== 'in_progress') &&
              projects.every((p) => p.status !== 'assigned') &&
              offers.every((o) => o.status !== 'sent') && (
                <p className="text-sm text-brand-900/60">No pending action items right now.</p>
              )}
          </div>
        </section>
      </div>
    </div>
  );
}
