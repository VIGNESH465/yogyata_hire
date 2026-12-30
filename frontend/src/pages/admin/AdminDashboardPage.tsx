import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Users, ShieldCheck, Briefcase, FileText, UserCheck, UserX, Clock } from 'lucide-react';
import { adminService } from '../../services/adminService';
import type { AdminRecruiterItem, AdminSummaryResponse } from '../../types/api';
import { PageHeader } from '../../components/common/PageHeader';
import { StatCard } from '../../components/common/StatCard';
import { LoadingState } from '../../components/common/LoadingState';
import { ErrorState } from '../../components/common/ErrorState';
import { formatDateTime } from '../../utils/format';

export function AdminDashboardPage() {
  const [summary, setSummary] = useState<AdminSummaryResponse | null>(null);
  const [pending, setPending] = useState<AdminRecruiterItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [sumRes, pendRes] = await Promise.all([
        adminService.getSummary(),
        adminService.listPendingRecruiters(),
      ]);
      setSummary(sumRes);
      setPending(pendRes);
    } catch (err) {
      setError((err as Error).message || 'Could not load admin dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) return <LoadingState label="Loading admin dashboard..." />;
  if (error || !summary) return <ErrorState message={error || 'Unable to load metrics.'} onRetry={load} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Admin Dashboard"
        subtitle="Real-time platform metrics and recruiter verification queue."
        actions={
          <Link to="/admin/recruiters" className="btn text-xs">
            <ShieldCheck className="h-4 w-4" />
            Review Recruiter Requests
          </Link>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total Users" value={summary.total_users} icon={Users} hint={`${summary.active_users_count} active · ${summary.suspended_users_count} suspended`} />
        <StatCard label="Candidates" value={summary.candidates_count} icon={UserCheck} />
        <StatCard label="Recruiters" value={summary.recruiters_count} icon={ShieldCheck} hint={`${summary.approved_recruiters_count} approved · ${summary.rejected_recruiters_count} rejected`} />
        <StatCard label="Pending Approvals" value={summary.pending_recruiters_count} icon={Clock} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard label="Total Jobs" value={summary.total_jobs_count} icon={Briefcase} hint={`${summary.published_jobs_count} published`} />
        <StatCard label="Total Applications" value={summary.total_applications_count} icon={FileText} />
        <StatCard label="Admin Accounts" value={summary.admins_count} icon={UserX} />
      </div>

      <section className="yg-card p-6">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-bold text-brand-900">Pending recruiter requests</h2>
            <p className="text-xs text-brand-900/60">Approve or reject accounts from the Recruiter Approvals page.</p>
          </div>
          <Link to="/admin/recruiters" className="link text-xs">
            Open approvals
          </Link>
        </div>
        {pending.length === 0 ? (
          <p className="rounded-xl bg-brand-50/50 p-4 text-sm text-brand-900/65">
            No pending recruiter registrations right now.
          </p>
        ) : (
          <ul className="divide-y divide-brand-100">
            {pending.slice(0, 5).map((r) => (
              <li key={r.user_id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <div>
                  <p className="font-bold text-brand-900">{r.full_name} — {r.company_name}</p>
                  <p className="text-xs text-brand-900/60">{r.email} · Requested {formatDateTime(r.created_at)}</p>
                </div>
                <Link to="/admin/recruiters" className="btn-secondary py-1.5 text-xs">
                  Review
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
