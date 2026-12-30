import { useCallback, useEffect, useState } from 'react';
import { Bell, CheckCheck, Trash2 } from 'lucide-react';
import { notificationService } from '../../services/notificationService';
import type { NotificationResponse } from '../../types/api';
import { useToast } from '../../context/ToastContext';
import { PageHeader } from './PageHeader';
import { LoadingState } from './LoadingState';
import { ErrorState } from './ErrorState';
import { EmptyState } from './EmptyState';
import { formatDateTime } from '../../utils/format';
import { cn } from '../../utils/cn';

export function NotificationsView() {
  const { showToast } = useToast();
  const [items, setItems] = useState<NotificationResponse[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [filter, setFilter] = useState<'all' | 'unread' | 'read'>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [listRes, countRes] = await Promise.all([
        notificationService.list({
          is_read: filter === 'all' ? undefined : filter === 'read',
          page: 1,
          page_size: 50,
        }),
        notificationService.getUnreadCount(),
      ]);
      setItems(listRes.items);
      setUnreadCount(countRes.unread_count);
    } catch (err) {
      setError((err as Error).message || 'Could not load notifications.');
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleMarkRead = async (id: string) => {
    try {
      await notificationService.markRead(id);
      await load();
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  const handleMarkAll = async () => {
    try {
      const res = await notificationService.markAllRead();
      showToast(res.message, 'success');
      await load();
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await notificationService.remove(id);
      showToast('Notification deleted', 'success');
      await load();
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications"
        subtitle={`In-app updates from Yogyata (${unreadCount} unread). External email delivery is disabled for this MVP.`}
        actions={
          unreadCount > 0 ? (
            <button type="button" onClick={handleMarkAll} className="btn-secondary text-xs">
              <CheckCheck className="h-4 w-4" />
              Mark all read
            </button>
          ) : undefined
        }
      />

      <div className="flex items-center gap-2">
        {(['all', 'unread', 'read'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setFilter(tab)}
            className={cn(
              'rounded-xl px-4 py-2 text-xs font-semibold capitalize transition-colors',
              filter === tab
                ? 'bg-brand-600 text-white shadow-sm'
                : 'border border-brand-200 bg-white text-brand-900/70 hover:bg-brand-50',
            )}
          >
            {tab}
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingState label="Loading notifications..." />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : items.length === 0 ? (
        <EmptyState
          title="No notifications"
          description="You are all caught up. Important workflow updates will appear here."
        />
      ) : (
        <div className="yg-card divide-y divide-brand-100">
          {items.map((n) => (
            <article
              key={n.id}
              className={cn('flex items-start justify-between gap-4 p-5', !n.is_read && 'bg-brand-50/40')}
            >
              <div className="flex items-start gap-3">
                <div className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-100 text-brand-700">
                  <Bell className="h-4 w-4" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-bold text-brand-900">{n.title}</h3>
                    {!n.is_read && (
                      <span className="rounded-full bg-brand-600 px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                        Unread
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-brand-900/75">{n.message}</p>
                  <p className="mt-1 text-xs text-brand-900/45">{formatDateTime(n.created_at)}</p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {!n.is_read && (
                  <button
                    type="button"
                    onClick={() => handleMarkRead(n.id)}
                    className="rounded-lg border border-brand-200 px-2.5 py-1.5 text-xs font-semibold text-brand-700 hover:bg-brand-50"
                  >
                    Mark read
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleDelete(n.id)}
                  aria-label="Delete notification"
                  className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
