import { useCallback, useEffect, useState } from 'react';
import { adminService } from '../../services/adminService';
import type { AccountStatus, AdminUserResponse, BackendUserRole } from '../../types/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { PageHeader } from '../../components/common/PageHeader';
import { LoadingState } from '../../components/common/LoadingState';
import { ErrorState } from '../../components/common/ErrorState';
import { EmptyState } from '../../components/common/EmptyState';
import { StatusBadge } from '../../components/common/StatusBadge';
import { formatDateTime } from '../../utils/format';

export function AdminUsersPage() {
  const { user: currentAdmin } = useAuth();
  const { showToast } = useToast();
  const [users, setUsers] = useState<AdminUserResponse[]>([]);
  const [roleFilter, setRoleFilter] = useState<BackendUserRole | ''>('');
  const [statusFilter, setStatusFilter] = useState<AccountStatus | ''>('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await adminService.listUsers({
        role: roleFilter || undefined,
        account_status: statusFilter || undefined,
        page: 1,
        page_size: 100,
      });
      setUsers(res.items);
    } catch (err) {
      setError((err as Error).message || 'Could not load users.');
    } finally {
      setLoading(false);
    }
  }, [roleFilter, statusFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleToggleStatus = async (target: AdminUserResponse, nextStatus: AccountStatus) => {
    setBusyId(target.id);
    try {
      await adminService.updateUserStatus(target.id, nextStatus);
      showToast(`Account set to ${nextStatus}`, 'success', target.email);
      await load();
    } catch (err) {
      showToast((err as Error).message || 'Could not update account status.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="User Management"
        subtitle="Inspect registered accounts and suspend or reactivate non-admin users."
      />

      <div className="yg-card flex flex-wrap gap-3 p-4">
        <select
          aria-label="Filter by role"
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value as BackendUserRole | '')}
          className="input w-48"
        >
          <option value="">All roles</option>
          <option value="candidate">Candidate</option>
          <option value="recruiter">Recruiter</option>
          <option value="admin">Admin</option>
        </select>
        <select
          aria-label="Filter by account status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as AccountStatus | '')}
          className="input w-48"
        >
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
          <option value="suspended">Suspended</option>
        </select>
      </div>

      {loading ? (
        <LoadingState label="Loading users..." />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : users.length === 0 ? (
        <EmptyState title="No users found" description="Try clearing the role or status filter." />
      ) : (
        <div className="yg-card overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b border-brand-100 bg-brand-50/60 text-xs font-bold uppercase tracking-wider text-brand-900/60">
              <tr>
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Created</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-100">
              {users.map((u) => {
                const isProtected = u.role === 'admin' || u.id === currentAdmin?.id;
                return (
                  <tr key={u.id} className="hover:bg-brand-50/30">
                    <td className="px-4 py-3">
                      <p className="font-bold text-brand-900">{u.full_name}</p>
                      <p className="text-xs text-brand-900/60">{u.email}{u.company_name ? ` · ${u.company_name}` : ''}</p>
                    </td>
                    <td className="px-4 py-3 capitalize">{u.role}</td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1.5">
                        <StatusBadge status={u.account_status} />
                        {u.approval_status && <StatusBadge status={u.approval_status} />}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-brand-900/60">{formatDateTime(u.created_at)}</td>
                    <td className="px-4 py-3 text-right">
                      {isProtected ? (
                        <span className="text-xs text-brand-900/40">Protected</span>
                      ) : u.account_status === 'active' ? (
                        <button
                          type="button"
                          disabled={busyId === u.id}
                          onClick={() => handleToggleStatus(u, 'suspended')}
                          className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                        >
                          Suspend
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={busyId === u.id}
                          onClick={() => handleToggleStatus(u, 'active')}
                          className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"
                        >
                          Activate
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
