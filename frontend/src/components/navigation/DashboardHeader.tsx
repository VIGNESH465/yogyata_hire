import { Menu } from 'lucide-react';
import { NotificationDropdown } from './NotificationDropdown';
import { ProfileDropdown } from './ProfileDropdown';
import { UserRole } from '../../types';

interface DashboardHeaderProps {
  role: UserRole;
  pageTitle: string;
  onOpenMobileMenu: () => void;
}

const PORTAL_LABELS: Record<UserRole, string> = {
  candidate: 'Candidate Portal',
  recruiter: 'Recruiter Portal',
  admin: 'Admin Portal',
};

export function DashboardHeader({ role, pageTitle, onOpenMobileMenu }: DashboardHeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-brand-100 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="grid h-10 w-10 place-items-center rounded-xl border border-brand-200/80 text-brand-900 hover:bg-brand-50 lg:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="min-w-0">
            <p className="hidden text-[11px] font-bold uppercase tracking-wider text-brand-600 sm:block">
              {PORTAL_LABELS[role]}
            </p>
            <h1 className="truncate font-display text-lg font-extrabold text-brand-900 sm:text-xl">
              {pageTitle}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2.5 sm:gap-3">
          {role === 'admin' && <NotificationDropdown role={role} />}
          <ProfileDropdown role={role} />
        </div>
      </div>
    </header>
  );
}
