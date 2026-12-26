import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CheckCheck, Filter } from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import { AppNotification, UserRole } from '../../types';
import { PageHeader } from './PageHeader';
import { EmptyState } from './EmptyState';
import { Tabs } from './Tabs';
import { FilterSelect } from './FilterSelect';
import { cn } from '../../utils/cn';

const CATEGORY_OPTIONS = [
  { label: 'Applications', value: 'application' },
  { label: 'Assessments', value: 'assessment' },
  { label: 'Evaluations', value: 'evaluation' },
  { label: 'Offers', value: 'offer' },
  { label: 'Onboarding', value: 'onboarding' },
  { label: 'System', value: 'system' },
];

type ReadFilter = 'all' | 'unread' | 'read';

export function NotificationsView({ role }: { role: UserRole }) {
  const { notifications, markNotificationRead, markAllNotificationsRead } = useAppData();
  const [filter, setFilter] = useState<ReadFilter>('all');
  const [category, setCategory] = useState('');

  const roleItems = notifications.filter((n) => n.role === role);
  const unreadCount = roleItems.filter((n) => !n.read).length;
  const readCount = roleItems.length - unreadCount;

  const shown = roleItems.filter((n) => {
    const matchesRead =
      filter === 'all' || (filter === 'unread' ? !n.read : n.read);
    const matchesCategory = !category || n.category === category;
    return matchesRead && matchesCategory;
  });

  const hasFilters = filter !== 'all' || Boolean(category);

  const clearFilters = () => {
    setFilter('all');
    setCategory('');
  };

  const emptyStateFor = (readFilter: ReadFilter): { title: string; description: string } => {
    if (category) {
      return {
        title: 'No notifications match these filters',
        description: 'Try a different category or clear the filters to see all updates.',
      };
    }
    if (readFilter === 'unread') {
      return { title: 'No unread notifications', description: 'You are all caught up.' };
    }
    if (readFilter === 'read') {
      return { title: 'No read notifications yet', description: 'Notifications you open or mark as read will appear here.' };
    }
    return { title: 'No notifications to show', description: 'Updates about your hiring workflow will appear here.' };
  };

  const empty = emptyStateFor(filter);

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

      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="overflow-x-auto pb-1">
          <Tabs
            activeId={filter}
            onChange={(id) => setFilter(id as ReadFilter)}
            tabs={[
              { id: 'all', label: 'All', count: roleItems.length },
              { id: 'unread', label: 'Unread', count: unreadCount },
              { id: 'read', label: 'Read', count: readCount },
            ]}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-900/55">
            <Filter className="h-3.5 w-3.5" />
            Category
          </span>
          <FilterSelect
            label="All categories"
            value={category}
            onChange={setCategory}
            options={CATEGORY_OPTIONS}
            className="sm:w-44"
          />
        </div>
      </div>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-xs text-brand-900/55">
        <span className="font-medium">
          Showing {shown.length} of {roleItems.length} {roleItems.length === 1 ? 'notification' : 'notifications'}
          {category ? ` in ${CATEGORY_OPTIONS.find((c) => c.value === category)?.label ?? category}` : ''}
          {filter !== 'all' ? ` · ${filter === 'unread' ? 'Unread only' : 'Read only'}` : ''}.
        </span>
        {hasFilters && (
          <button type="button" onClick={clearFilters} className="link text-xs">
            Clear filters
          </button>
        )}
      </div>

      {shown.length === 0 ? (
        <EmptyState
          icon={Bell}
          title={empty.title}
          description={empty.description}
          action={
            hasFilters ? (
              <button type="button" onClick={clearFilters} className="btn-secondary">
                Clear filters
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-3">
          {shown.map((item: AppNotification) => (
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
                  aria-hidden="true"
                />
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-bold text-brand-900">{item.title}</h3>
                    <span
                      className={cn(
                        'rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide',
                        item.read
                          ? 'bg-slate-100 text-slate-600'
                          : 'bg-brand-600 text-white',
                      )}
                    >
                      {item.read ? 'Read' : 'Unread'}
                    </span>
                  </div>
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
