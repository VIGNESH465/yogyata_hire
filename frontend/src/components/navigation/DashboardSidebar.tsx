import { useEffect } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Briefcase,
  FileText,
  ClipboardList,
  Upload,
  BarChart3,
  Gift,
  UserCheck,
  User,
  Bell,
  ScanSearch,
  Users,
  CheckSquare,
  LogOut,
  X,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import { BrandLogo } from '../ui/BrandLogo';
import { useAuth } from '../../context/AuthContext';
import { UserRole } from '../../types';
import { cn } from '../../utils/cn';

interface NavEntry {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  section?: string;
}

const CANDIDATE_NAV: NavEntry[] = [
  { to: '/candidate/dashboard', label: 'Dashboard', icon: LayoutDashboard, section: 'Overview' },
  { to: '/candidate/jobs', label: 'Browse Jobs', icon: Briefcase, section: 'Opportunities' },
  { to: '/candidate/applications', label: 'My Applications', icon: FileText, section: 'Opportunities' },
  { to: '/candidate/screening', label: 'AI Resume Screening', icon: ScanSearch, section: 'Evaluation' },
  { to: '/candidate/assessments', label: 'Assessments', icon: ClipboardList, section: 'Evaluation' },
  { to: '/candidate/submissions', label: 'Project Submission', icon: Upload, section: 'Evaluation' },
  { to: '/candidate/evaluations', label: 'Evaluation Reports', icon: BarChart3, section: 'Evaluation' },
  { to: '/candidate/interviews', label: 'AI Interview', icon: ScanSearch, section: 'Evaluation' },
  { to: '/candidate/offers', label: 'Offers', icon: Gift, section: 'Hiring' },
  { to: '/candidate/onboarding', label: 'Onboarding', icon: UserCheck, section: 'Hiring' },
  { to: '/candidate/notifications', label: 'Notifications', icon: Bell, section: 'Account' },
  { to: '/candidate/profile', label: 'Profile & Settings', icon: User, section: 'Account' },
];

const RECRUITER_NAV: NavEntry[] = [
  { to: '/recruiter/dashboard', label: 'Dashboard', icon: LayoutDashboard, section: 'Overview' },
  { to: '/recruiter/jobs', label: 'Job Management', icon: Briefcase, section: 'Jobs & Pipeline' },
  { to: '/recruiter/applicants', label: 'Applicants', icon: Users, section: 'Jobs & Pipeline' },
  { to: '/recruiter/screening', label: 'AI Resume Screening', icon: ScanSearch, section: 'AI Decision Support' },
  { to: '/recruiter/comparison', label: 'Candidate Comparison', icon: BarChart3, section: 'AI Decision Support' },
  { to: '/recruiter/assessments', label: 'Assessments', icon: ClipboardList, section: 'Assessments' },
  { to: '/recruiter/project-evaluation', label: 'Project Evaluation', icon: Upload, section: 'Assessments' },
  { to: '/recruiter/decisions', label: 'Hiring Decisions', icon: CheckSquare, section: 'Selection & Offer' },
  { to: '/recruiter/offers', label: 'Offer Management', icon: Gift, section: 'Selection & Offer' },
  { to: '/recruiter/onboarding', label: 'Onboarding', icon: UserCheck, section: 'Selection & Offer' },
  { to: '/recruiter/notifications', label: 'Notifications', icon: Bell, section: 'Account' },
  { to: '/recruiter/profile', label: 'Profile & Settings', icon: User, section: 'Account' },
];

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
  const items = role === 'recruiter' ? RECRUITER_NAV : CANDIDATE_NAV;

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

  const grouped = items.reduce<{ section: string; entries: NavEntry[] }[]>((acc, item) => {
    const section = item.section ?? 'Menu';
    const existing = acc.find((g) => g.section === section);
    if (existing) existing.entries.push(item);
    else acc.push({ section, entries: [item] });
    return acc;
  }, []);

  const handleLogout = () => {
    logout();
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
        <Link
          to="/"
          onClick={isMobile ? onCloseMobile : undefined}
          aria-label="Yogyata home"
          className="min-w-0"
        >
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
            title={compact ? 'Expand sidebar' : 'Collapse sidebar'}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-white/70 transition-colors hover:bg-white/10 hover:text-white"
          >
            {compact ? <PanelLeftOpen className="h-5 w-5" /> : <PanelLeftClose className="h-5 w-5" />}
          </button>
        )}
      </div>

      {!compact && (
        <div className="shrink-0 px-5 pt-4">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-400/30 bg-brand-600/20 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-brand-200">
            {role === 'recruiter' ? 'Recruiter Workspace' : 'Candidate Portal'}
          </span>
        </div>
      )}

      <nav
        aria-label={role === 'recruiter' ? 'Recruiter navigation' : 'Candidate navigation'}
        className={cn(
          'yg-scroll-thin min-h-0 flex-1 space-y-5 overflow-y-auto overflow-x-hidden pb-4',
          compact ? 'mt-3 px-2' : 'mt-4 px-3',
        )}
      >
        {grouped.map((group, groupIndex) => (
          <div key={group.section}>
            {compact ? (
              groupIndex > 0 && <div className="mx-auto mb-2 h-px w-8 bg-white/10" aria-hidden="true" />
            ) : (
              <p className="mb-1.5 px-3 text-[10px] font-bold uppercase tracking-[0.14em] text-brand-200/45">
                {group.section}
              </p>
            )}
            <div className="space-y-0.5">
              {group.entries.map((entry) => {
                const Icon = entry.icon;
                return (
                  <NavLink
                    key={entry.to}
                    to={entry.to}
                    end={entry.to.endsWith('/jobs')}
                    onClick={isMobile ? onCloseMobile : undefined}
                    title={compact ? entry.label : undefined}
                    aria-label={compact ? entry.label : undefined}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center rounded-xl text-sm font-medium transition-all',
                        compact ? 'justify-center px-0 py-3' : 'gap-3 px-3 py-2',
                        isActive
                          ? 'bg-brand-600 font-semibold text-white shadow-md shadow-brand-600/30'
                          : 'text-brand-100/75 hover:bg-white/10 hover:text-white',
                      )
                    }
                  >
                    <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                    {compact ? (
                      <span className="sr-only">{entry.label}</span>
                    ) : (
                      <span className="truncate">{entry.label}</span>
                    )}
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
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
          <div
            className="fixed inset-0 bg-brand-950/60 backdrop-blur-sm"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-[100dvh] w-72 max-w-[85vw] shadow-2xl">
            {renderSidebarContent(false, true)}
          </aside>
        </div>
      )}
    </>
  );
}
