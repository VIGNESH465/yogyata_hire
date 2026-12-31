import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { applicationService } from '../../services/applicationService';
import type { ApplicationResponse } from '../../types/api';
import { PageHeader } from '../../components/common/PageHeader';
import { StatusBadge } from '../../components/common/StatusBadge';
import { LoadingState } from '../../components/common/LoadingState';
import { ErrorState } from '../../components/common/ErrorState';
import { EmptyState } from '../../components/common/EmptyState';
import { formatDate } from '../../utils/format';

export function MyApplicationsPage() {
  const [items, setItems] = useState<ApplicationResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await applicationService.listMyApplications({ page_size: 50 });
      setItems(res.items);
    } catch (err) {
      setError((err as Error).message || 'Could not load applications.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) return <LoadingState label="Loading your applications..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Application"
        subtitle="Open an application to progress step-by-step: Resume Screening → Assessment Test → Project Test → Final Result."
      />
      {items.length === 0 ? (
        <EmptyState
          title="No applications yet"
          description="Visit Explore Jobs and submit your first application to start the interview pipeline."
          action={<Link to="/candidate/jobs" className="btn">Explore Jobs</Link>}
        />
      ) : (
        <div className="space-y-3">
          {items.map((app) => (
            <article key={app.id} className="yg-card flex flex-wrap items-center justify-between gap-4 p-5">
              <div>
                <Link to={`/candidate/applications/${app.id}`} className="font-display text-lg font-bold text-brand-900 hover:text-brand-600">
                  {app.job_title ?? 'Job'}
                </Link>
                <p className="text-xs text-brand-900/60">
                  {app.company_name ?? 'Employer'} · Applied {formatDate(app.applied_at)}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <StatusBadge status={app.status} />
                <Link to={`/candidate/applications/${app.id}`} className="btn py-1.5 text-xs">
                  {['selected', 'rejected', 'withdrawn'].includes(app.status) ? 'View Result' : 'Start Interview'}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
