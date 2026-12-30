import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';
import { adminService } from '../../services/adminService';
import type { AdminRecruiterItem, RecruiterApprovalStatus } from '../../types/api';
import { useToast } from '../../context/ToastContext';
import { PageHeader } from '../../components/common/PageHeader';
import { LoadingState } from '../../components/common/LoadingState';
import { ErrorState } from '../../components/common/ErrorState';
import { EmptyState } from '../../components/common/EmptyState';
import { StatusBadge } from '../../components/common/StatusBadge';
import { formatDateTime } from '../../utils/format';
import { cn } from '../../utils/cn';

const STATUS_TABS: { value: RecruiterApprovalStatus | 'all'; label: string }[] = [
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'all', label: 'All Recruiters' },
];

export function AdminRecruitersPage() {
  const { showToast } = useToast();
  const [tab, setTab] = useState<RecruiterApprovalStatus | 'all'>('pending');
  const [items, setItems] = useState<AdminRecruiterItem[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      if (tab === 'pending') {
        const rows = await adminService.listPendingRecruiters();
        setItems(rows);
      } else {
        const res = await adminService.listRecruiters({
          approval_status: tab === 'all' ? undefined : tab,
          page: 1,
          page_size: 50,
        });
        setItems(res.items);
      }
    } catch (err) {
      setError((err as Error).message || 'Could not load recruiter accounts.');
    } finally {
      setLoading(false);
    }
  }, [tab]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleDecision = async (rec: AdminRecruiterItem, action: 'approve' | 'reject') => {
    setBusyId(rec.user_id);
    try {
      const note = notes[rec.user_id]?.trim() || undefined;
      if (action === 'approve') {
        await adminService.approveRecruiter(rec.user_id, note);
        showToast('Recruiter approved', 'success', `${rec.full_name} (${rec.company_name}) can now access recruiter features.`);
      } else {
        await adminService.rejectRecruiter(rec.user_id, note);
        showToast('Recruiter rejected', 'info', `Access rejected for ${rec.full_name}. Refresh tokens revoked.`);
      }
      await load();
    } catch (err) {
      showToast((err as Error).message || 'Action failed', 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Recruiter Approvals"
        subtitle="Verify recruiter registrations, record optional review notes, and control access."
      />

      <div className="flex flex-wrap gap-2">
        {STATUS_TABS.map((t) => (
          <button
            key={t.value}
            type="button"
            onClick={() => setTab(t.value)}
            className={cn(
              'rounded-xl px-4 py-2 text-xs font-semibold transition-colors',
              tab === t.value
                ? 'bg-brand-600 text-white shadow-sm'
                : 'border border-brand-200 bg-white text-brand-900/75 hover:bg-brand-50',
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingState label="Loading recruiters..." />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : items.length === 0 ? (
        <EmptyState
          title="No recruiters found"
          description="There are no recruiter accounts matching this filter."
        />
      ) : (
        <div className="space-y-4">
          {items.map((rec) => (
            <article key={rec.user_id} className="yg-card space-y-4 p-6">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display text-lg font-extrabold text-brand-900">{rec.full_name}</h3>
                    <StatusBadge status={rec.approval_status} />
                  </div>
                  <p className="mt-1 text-sm font-medium text-brand-700">
                    {rec.company_name}{rec.job_title ? ` · ${rec.job_title}` : ''}
                  </p>
                  <p className="mt-1 text-xs text-brand-900/60">
                    {rec.email}{rec.phone ? ` · ${rec.phone}` : ''} · Registered {formatDateTime(rec.created_at)}
                  </p>
                  {rec.review_note && (
                    <p className="mt-2 rounded-lg bg-brand-50 px-3 py-2 text-xs text-brand-900/80">
                      <strong>Review note:</strong> {rec.review_note}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-col gap-3 border-t border-brand-100 pt-4 sm:flex-row sm:items-center">
                <input
                  type="text"
                  value={notes[rec.user_id] ?? ''}
                  onChange={(e) => setNotes((prev) => ({ ...prev, [rec.user_id]: e.target.value }))}
                  placeholder="Optional review note..."
                  className="input flex-1 text-sm"
                />
                <div className="flex gap-2">
                  {rec.approval_status !== 'approved' && (
                    <button
                      type="button"
                      disabled={busyId === rec.user_id}
                      onClick={() => handleDecision(rec, 'approve')}
                      className="btn py-2 text-xs"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Approve
                    </button>
                  )}
                  {rec.approval_status !== 'rejected' && (
                    <button
                      type="button"
                      disabled={busyId === rec.user_id}
                      onClick={() => handleDecision(rec, 'reject')}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                    >
                      <XCircle className="h-4 w-4" />
                      Reject
                    </button>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
