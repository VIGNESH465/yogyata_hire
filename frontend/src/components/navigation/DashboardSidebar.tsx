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
  Sparkles,
  PlusCircle,
  LogOut,
  X,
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
  { to: '/candidate/interviews', label: 'AI Interview', icon: Sparkles, section: 'Evaluation' },
  { to: '/candidate/offers', label: 'Offers', icon: Gift, section: 'Hiring' },
  { to: '/candidate/onboarding', label: 'Onboarding', icon: UserCheck, section: 'Hiring' },
  { to: '/candidate/notifications', label: 'Notifications', icon: Bell, section: 'Account' },
  { to: '/candidate/profile', label: 'Profile & Settings', icon: User, section: 'Account' },
];

const RECRUITER_NAV: NavEntry[] = [
  { to: '/recruiter/dashboard', label: 'Dashboard', icon: LayoutDashboard, section: 'Overview' },
  { to: '/recruiter/jobs', label: 'Job Management', icon: Briefcase, section: 'Jobs & Pipeline' },
  { to: '/recruiter/jobs/create', label: 'Create Job', icon: PlusCircle, section: 'Jobs & Pipeline' },
  { to: '/recruiter/applicants', label: 'Applicants', icon: Users, section: 'Jobs & Pipeline' },
  { to: '/recruiter/screening', label: 'AI Resume Screening', icon: ScanSearch, section: 'AI Decision Support' },
  { to: '/recruiter/comparison', label: 'Candidate Comparison', icon: BarChart3, section: 'AI Decision Support' },
  { to: '/recruiter/assessments', label: 'Assessments', icon: ClipboardList, section: 'Assessments' },
  { to: '/recruiter/project-evaluation', label: 'Project Evaluation', icon: Upload, section: 'Assessments' },
  { to: '/recruiter/interviews', label: 'AI Interview', icon: Sparkles, section: 'Assessments' },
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
}

export function DashboardSidebar({ role, mobileOpen, onCloseMobile }: DashboardSidebarProps) {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const items = role === 'recruiter' ? RECRUITER_NAV : CANDIDATE_NAV;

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

  const sidebarContent = (
    <div className="flex h-full flex-col bg-gradient-to-b from-brand-900 via-[#0E2650] to-brand-950 text-white">
      <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
        <Link to="/" onClick={onCloseMobile} aria-label="Yogyata home">
          <BrandLogo dark size="md" />
        </Link>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close sidebar"
          className="rounded-lg p-1.5 text-white/70 hover:bg-white/10 hover:text-white lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="px-5 pt-4">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-400/30 bg-brand-600/20 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-brand-200">
          {role === 'recruiter' ? 'Recruiter Workspace' : 'Candidate Portal'}
        </span>
      </div>

      <nav className="yg-scroll-thin mt-4 flex-1 space-y-5 overflow-y-auto px-3 pb-4">
        {grouped.map((group) => (
          <div key={group.section}>
            <p className="mb-1.5 px-3 text-[10px] font-bold uppercase tracking-[0.14em] text-brand-200/45">
              {group.section}
            </p>
            <div className="space-y-0.5">
              {group.entries.map((entry) => {
                const Icon = entry.icon;
                return (
                  <NavLink
                    key={entry.to}
                    to={entry.to}
                    end={entry.to.endsWith('/jobs')}
                    onClick={onCloseMobile}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-all',
                        isActive
                          ? 'bg-brand-600 font-semibold text-white shadow-md shadow-brand-600/30'
                          : 'text-brand-100/75 hover:bg-white/10 hover:text-white',
                      )
                    }
                  >
                    <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                    <span className="truncate">{entry.label}</span>
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-white/10 p-3">
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-brand-100/75 transition-colors hover:bg-white/10 hover:text-white"
        >
          <LogOut className="h-[18px] w-[18px]" aria-hidden="true" />
          <span>Log out</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:sticky lg:top-0 lg:block lg:h-screen lg:w-64 lg:shrink-0">
        {sidebarContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-brand-950/60 backdrop-blur-sm"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-72 max-w-[85vw] shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
