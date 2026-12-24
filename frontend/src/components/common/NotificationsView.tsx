import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import { UserRole } from '../../types';
import { PageHeader } from './PageHeader';
import { EmptyState } from './EmptyState';
import { Tabs } from './Tabs';
import { cn } from '../../utils/cn';

export function NotificationsView({ role }: { role: UserRole }) {
  const { notifications, markNotificationRead, markAllNotificationsRead } = useAppData();
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  const roleItems = notifications.filter((n) => n.role === role);
  const unreadCount = roleItems.filter((n) => !n.read).length;
  const shown = filter === 'unread' ? roleItems.filter((n) => !n.read) : roleItems;

  return (
    <div>
      <PageHeader
        title="Notifications"
        subtitle="Stay up to date on applications, assessments, evaluations, offers, and onboarding."
        actions={
          unreadCount > 0 ? (
            <button
              type="button"
              onClick={() => markAllNotificationsRead(role)}
              className="btn-secondary"
            >
              <CheckCheck className="h-4 w-4" />
              Mark all read
            </button>
          ) : undefined
        }
      />

      <div className="mb-5">
        <Tabs
          activeId={filter}
          onChange={(id) => setFilter(id as 'all' | 'unread')}
          tabs={[
            { id: 'all', label: 'All updates', count: roleItems.length },
            { id: 'unread', label: 'Unread', count: unreadCount },
          ]}
        />
      </div>

      {shown.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="No notifications to show"
          description={
            filter === 'unread'
              ? 'You have read all your notifications.'
              : 'Updates about your hiring workflow will appear here.'
          }
        />
      ) : (
        <div className="space-y-3">
          {shown.map((item) => (
            <article
              key={item.id}
              className={cn(
                'yg-card flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between',
                !item.read && 'border-brand-300 bg-brand-50/40',
              )}
            >
              <div className="flex items-start gap-3">
                <span
                  className={cn(
                    'mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full',
                    item.read ? 'bg-brand-200' : 'bg-brand-600',
                  )}
                />
                <div>
                  <h3 className="text-sm font-bold text-brand-900">{item.title}</h3>
                  <p className="mt-0.5 text-sm text-brand-900/70">{item.description}</p>
                  <p className="mt-1 text-xs font-medium capitalize text-brand-900/45">
                    {item.category} · {item.createdAt}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-3 pl-5 sm:pl-0">
                {!item.read && (
                  <button
                    type="button"
                    onClick={() => markNotificationRead(item.id)}
                    className="text-xs font-semibold text-brand-600 hover:underline"
                  >
                    Mark read
                  </button>
                )}
                <Link
                  to={item.to}
                  onClick={() => markNotificationRead(item.id)}
                  className="btn-secondary px-3.5 py-2 text-xs"
                >
                  Open
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
