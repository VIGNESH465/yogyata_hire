import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import { UserRole } from '../../types';
import { cn } from '../../utils/cn';

interface NotificationDropdownProps {
  role: UserRole;
}

export function NotificationDropdown({ role }: NotificationDropdownProps) {
  const { notifications, markNotificationRead, markAllNotificationsRead } = useAppData();
  const [open, setOpen] = useState(false);
  const [readFilter, setReadFilter] = useState<'all' | 'unread' | 'read'>('all');
  const ref = useRef<HTMLDivElement | null>(null);

  const items = notifications.filter((n) => n.role === role);
  const unreadCount = items.filter((n) => !n.read).length;
  const shownItems = items.filter((n) =>
    readFilter === 'all' ? true : readFilter === 'unread' ? !n.read : n.read,
  );

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Open notifications"
        aria-expanded={open}
        className="relative grid h-10 w-10 place-items-center rounded-xl border border-brand-200/80 bg-white text-brand-900/80 transition-colors hover:border-brand-400 hover:bg-brand-50 hover:text-brand-700"
      >
        <Bell className="h-[18px] w-[18px]" aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-brand-600 px-1 text-[10px] font-bold text-white shadow-sm">
            {unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="region"
          aria-label="Notifications dropdown"
          className="absolute right-0 z-40 mt-2 w-80 overflow-hidden rounded-2xl border border-brand-100 bg-white shadow-lift sm:w-96"
        >
          <div className="flex items-center justify-between border-b border-brand-100 px-4 py-3">
            <div>
              <h3 className="text-sm font-bold text-brand-900">Notifications</h3>
              <p className="text-xs text-brand-900/55">
                {unreadCount > 0 ? `${unreadCount} unread update(s)` : 'All caught up'}
              </p>
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => markAllNotificationsRead(role)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:text-brand-800"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                Mark all read
              </button>
            )}
          </div>

          <div className="flex items-center gap-1 border-b border-brand-100 bg-brand-50/40 px-3 py-2">
            {(
              [
                { id: 'all', label: `All (${items.length})` },
                { id: 'unread', label: `Unread (${unreadCount})` },
                { id: 'read', label: `Read (${items.length - unreadCount})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setReadFilter(tab.id)}
                aria-pressed={readFilter === tab.id}
                className={cn(
                  'rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors',
                  readFilter === tab.id
                    ? 'bg-white text-brand-700 shadow-sm'
                    : 'text-brand-900/55 hover:text-brand-900',
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="yg-scroll-thin max-h-80 overflow-y-auto divide-y divide-brand-100/70">
            {shownItems.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-brand-900/55">
                {readFilter === 'unread'
                  ? 'No unread notifications. You are all caught up.'
                  : readFilter === 'read'
                    ? 'No read notifications yet.'
                    : 'No notifications right now.'}
              </p>
            ) : (
              shownItems.slice(0, 5).map((item) => (
                <Link
                  key={item.id}
                  to={item.to}
                  onClick={() => {
                    markNotificationRead(item.id);
                    setOpen(false);
                  }}
                  className={cn(
                    'block px-4 py-3 transition-colors hover:bg-brand-50',
                    !item.read && 'bg-brand-50/60',
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-semibold text-brand-900">{item.title}</p>
                    <span
                      className={cn(
                        'mt-0.5 shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide',
                        item.read ? 'bg-slate-100 text-slate-600' : 'bg-brand-600 text-white',
                      )}
                    >
                      {item.read ? 'Read' : 'Unread'}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs leading-relaxed text-brand-900/65">
                    {item.description}
                  </p>
                  <p className="mt-1 text-[11px] font-medium text-brand-900/45">{item.createdAt}</p>
                </Link>
              ))
            )}
          </div>

          <div className="border-t border-brand-100 bg-brand-50/40 px-4 py-2.5 text-center">
            <Link
              to={`/${role}/notifications`}
              onClick={() => setOpen(false)}
              className="text-xs font-semibold text-brand-600 hover:text-brand-800 hover:underline"
            >
              View all notifications
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
