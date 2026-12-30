import { useEffect } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Briefcase,
  FileText,
  Gift,
  User,
  Bell,
  LogOut,
  X,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldCheck,
  Users,
  PlusCircle,
  BarChart3,
} from 'lucide-react';
import { BrandLogo } from '../ui/BrandLogo';
import { useAuth } from '../../context/AuthContext';
import { UserRole } from '../../types';
import { cn } from '../../utils/cn';

interface NavEntry {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  end?: boolean;
}

const CANDIDATE_NAV: NavEntry[] = [
  { to: '/candidate/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/candidate/jobs', label: 'Opportunities', icon: Briefcase },
  { to: '/candidate/applications', label: 'My Applications', icon: FileText },
  { to: '/candidate/evaluations', label: 'My Jobs', icon: BarChart3 },
  { to: '/candidate/offers', label: 'Offers', icon: Gift },
  { to: '/candidate/notifications', label: 'Notifications', icon: Bell },
  { to: '/candidate/profile', label: 'Profile', icon: User },
];

const RECRUITER_NAV: NavEntry[] = [
  { to: '/recruiter/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/recruiter/jobs/create', label: 'Post Job', icon: PlusCircle },
  { to: '/recruiter/jobs', label: 'My Jobs', icon: Briefcase, end: true },
  { to: '/recruiter/offers', label: 'Offers', icon: Gift },
  { to: '/recruiter/notifications', label: 'Notifications', icon: Bell },
  { to: '/recruiter/profile', label: 'Profile', icon: User },
];

const ADMIN_NAV: NavEntry[] = [
  { to: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/admin/recruiters', label: 'Recruiter Approvals', icon: ShieldCheck },
  { to: '/admin/users', label: 'User Management', icon: Users },
  { to: '/admin/notifications', label: 'Notifications', icon: Bell },
  { to: '/admin/profile', label: 'Account Security', icon: User },
];

const NAV_BY_ROLE: Record<UserRole, NavEntry[]> = {
  candidate: CANDIDATE_NAV,
  recruiter: RECRUITER_NAV,
  admin: ADMIN_NAV,
};

const BADGE_LABELS: Record<UserRole, string> = {
  candidate: 'Candidate Portal',
  recruiter: 'Recruiter Workspace',
  admin: 'Admin Portal',
};

interface DashboardSidebarProps {
  role: UserRole;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
}

export function DashboardSidebar({
  role,
  mobileOpen,
  onCloseMobile,
  collapsed,
  onToggleCollapse,
}: DashboardSidebarProps) {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const items = NAV_BY_ROLE[role];

  useEffect(() => {
    if (!mobileOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCloseMobile();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileOpen, onCloseMobile]);

  const handleLogout = async () => {
    await logout();
    onCloseMobile();
    navigate('/login');
  };

  const renderSidebarContent = (compact: boolean, isMobile: boolean) => (
    <div className="flex h-full min-h-0 flex-col bg-gradient-to-b from-brand-900 via-[#0E2650] to-brand-950 text-white">
      <div
        className={cn(
          'flex shrink-0 items-center border-b border-white/10',
          compact ? 'flex-col gap-2.5 px-2 py-4' : 'justify-between gap-2 px-5 py-4',
        )}
      >
        <Link to="/" onClick={isMobile ? onCloseMobile : undefined} aria-label="Yogyata home" className="min-w-0">
          <BrandLogo dark size="md" className={compact ? '[&>span:last-child]:hidden' : undefined} />
        </Link>

        {isMobile ? (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close sidebar"
            className="shrink-0 rounded-lg p-2 text-white/70 transition-colors hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={compact ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-pressed={compact}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-white/70 transition-colors hover:bg-white/10 hover:text-white"
          >
            {compact ? <PanelLeftOpen className="h-5 w-5" /> : <PanelLeftClose className="h-5 w-5" />}
          </button>
        )}
      </div>

      {!compact && (
        <div className="shrink-0 px-5 pt-4">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-400/30 bg-brand-600/20 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-brand-200">
            {BADGE_LABELS[role]}
          </span>
        </div>
      )}

      <nav
        aria-label={`${role} navigation`}
        className={cn(
          'yg-scroll-thin min-h-0 flex-1 space-y-1 overflow-y-auto overflow-x-hidden pb-4',
          compact ? 'mt-3 px-2' : 'mt-5 px-3',
        )}
      >
        {items.map((entry) => {
          const Icon = entry.icon;
          return (
            <NavLink
              key={entry.to}
              to={entry.to}
              end={entry.end}
              onClick={isMobile ? onCloseMobile : undefined}
              title={compact ? entry.label : undefined}
              aria-label={compact ? entry.label : undefined}
              className={({ isActive }) =>
                cn(
                  'flex items-center rounded-xl text-sm font-medium transition-all',
                  compact ? 'justify-center px-0 py-3' : 'gap-3 px-3.5 py-2.5',
                  isActive
                    ? 'bg-brand-600 font-semibold text-white shadow-md shadow-brand-600/30'
                    : 'text-brand-100/80 hover:bg-white/10 hover:text-white',
                )
              }
            >
              <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
              {compact ? <span className="sr-only">{entry.label}</span> : <span className="truncate">{entry.label}</span>}
            </NavLink>
          );
        })}
      </nav>

      <div className="shrink-0 border-t border-white/10 bg-[#0A1C3D]/60 p-3">
        <button
          type="button"
          onClick={handleLogout}
          title={compact ? 'Log out' : undefined}
          aria-label={compact ? 'Log out' : undefined}
          className={cn(
            'flex w-full items-center rounded-xl py-2.5 text-sm font-medium text-brand-100/75 transition-colors hover:bg-white/10 hover:text-white',
            compact ? 'justify-center px-0' : 'gap-3 px-3',
          )}
        >
          <LogOut className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
          {compact ? <span className="sr-only">Log out</span> : <span>Log out</span>}
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside
        className={cn(
          'hidden shrink-0 transition-[width] duration-200 ease-out lg:sticky lg:top-0 lg:block lg:h-screen',
          collapsed ? 'lg:w-20' : 'lg:w-64',
        )}
      >
        {renderSidebarContent(collapsed, false)}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation menu">
          <div className="fixed inset-0 bg-brand-950/60 backdrop-blur-sm" onClick={onCloseMobile} aria-hidden="true" />
          <aside className="relative z-10 h-[100dvh] w-72 max-w-[85vw] shadow-2xl">
            {renderSidebarContent(false, true)}
          </aside>
        </div>
      )}
    </>
  );
}
