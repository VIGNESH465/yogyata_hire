import { useEffect, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { DashboardSidebar } from '../components/navigation/DashboardSidebar';
import { DashboardHeader } from '../components/navigation/DashboardHeader';
import { UserRole } from '../types';

const SIDEBAR_COLLAPSED_KEY = 'yogyata_sidebar_collapsed';

const ROUTE_TITLES: Record<string, string> = {
  dashboard: 'Dashboard',
  recruiters: 'Recruiter Approvals',
  users: 'User Management',
  jobs: 'Explore Jobs',
  create: 'Hire Now',
  edit: 'Edit Job',
  applications: 'My Application',
  applicants: 'Applicant Management',
  candidates: 'Candidate Details',
  screening: 'AI Resume Screening',
  comparison: 'Candidate Comparison',
  assessments: 'Assessments',
  submissions: 'Project Submission',
  'project-evaluation': 'Project Evaluation',
  evaluations: 'Evaluation Reports',
  interviews: 'AI Interview',
  decisions: 'Hiring Decisions',
  offers: 'Offers',
  inbox: 'Inbox',
  security: 'Account & Security',
  onboarding: 'Onboarding',
  notifications: 'Notifications',
  profile: 'Profile',
  apply: 'Apply for Job',
};

function resolveTitle(pathname: string): string {
  const parts = pathname.split('/').filter(Boolean);
  if (parts[1] === 'jobs' && parts[3] === 'edit') return 'Edit Job';
  if (parts[1] === 'jobs' && parts[2] === 'create') return 'Hire Now';
  if (parts[0] === 'recruiter' && parts[1] === 'jobs') return 'Jobs';
  for (let i = parts.length - 1; i >= 1; i -= 1) {
    const key = parts[i];
    if (ROUTE_TITLES[key]) return ROUTE_TITLES[key];
  }
  return 'Dashboard';
}

interface DashboardLayoutProps {
  role: UserRole;
  children: ReactNode;
}

export function DashboardLayout({ role, children }: DashboardLayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const { pathname } = useLocation();
  const title = resolveTitle(pathname);

  useEffect(() => {
    try {
      localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(collapsed));
    } catch {
      // Ignore UI preference storage errors
    }
  }, [collapsed]);

  return (
    <div className="min-h-screen bg-surface-muted lg:flex">
      <DashboardSidebar
        role={role}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((prev) => !prev)}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <DashboardHeader
          role={role}
          pageTitle={title}
          onOpenMobileMenu={() => setMobileOpen(true)}
        />
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
