import { useState, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { DashboardSidebar } from '../components/navigation/DashboardSidebar';
import { DashboardHeader } from '../components/navigation/DashboardHeader';
import { UserRole } from '../types';

const ROUTE_TITLES: Record<string, string> = {
  dashboard: 'Dashboard',
  jobs: 'Jobs',
  create: 'Create Job',
  applications: 'My Applications',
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
  onboarding: 'Onboarding',
  notifications: 'Notifications',
  profile: 'Profile & Settings',
  apply: 'Apply for Job',
};

function resolveTitle(pathname: string): string {
  const parts = pathname.split('/').filter(Boolean);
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
  const { pathname } = useLocation();
  const title = resolveTitle(pathname);

  return (
    <div className="min-h-screen bg-surface-muted lg:flex">
      <DashboardSidebar
        role={role}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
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
