import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronDown, LogOut, Settings, User, ArrowLeftRight } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useAppData } from '../../context/AppDataContext';
import { UserRole } from '../../types';
import { getInitials } from '../../utils/format';

export function ProfileDropdown({ role }: { role: UserRole }) {
  const { logout } = useAuth();
  const { candidateProfile, recruiterProfile } = useAppData();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);

  const name = role === 'recruiter' ? recruiterProfile.name : candidateProfile.name;
  const sub = role === 'recruiter' ? recruiterProfile.roleTitle : candidateProfile.headline;
  const email = role === 'recruiter' ? recruiterProfile.email : candidateProfile.email;

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const handleLogout = () => {
    logout();
    setOpen(false);
    navigate('/login');
  };

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-label="Open account menu"
        className="flex items-center gap-2.5 rounded-xl border border-brand-200/80 bg-white px-2.5 py-1.5 text-left transition-colors hover:border-brand-400 hover:bg-brand-50"
      >
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-brand-600 to-brand-400 text-xs font-bold text-white">
          {getInitials(name)}
        </span>
        <span className="hidden min-w-0 sm:block">
          <span className="block truncate text-xs font-bold text-brand-900">{name}</span>
          <span className="block truncate text-[11px] capitalize text-brand-900/55">{role}</span>
        </span>
        <ChevronDown className="h-4 w-4 text-brand-900/50" aria-hidden="true" />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 z-40 mt-2 w-60 overflow-hidden rounded-2xl border border-brand-100 bg-white p-1.5 shadow-lift"
        >
          <div className="border-b border-brand-100 px-3 py-2.5">
            <p className="truncate text-sm font-bold text-brand-900">{name}</p>
            <p className="truncate text-xs text-brand-900/55">{email}</p>
            <p className="mt-1 truncate text-[11px] font-medium text-brand-600">{sub}</p>
          </div>
          <Link
            role="menuitem"
            to={`/${role}/profile`}
            onClick={() => setOpen(false)}
            className="mt-1 flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-brand-900/85 hover:bg-brand-50 hover:text-brand-700"
          >
            <User className="h-4 w-4" />
            Profile &amp; Settings
          </Link>
          <Link
            role="menuitem"
            to={`/${role}/profile`}
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-brand-900/85 hover:bg-brand-50 hover:text-brand-700"
          >
            <Settings className="h-4 w-4" />
            Account Preferences
          </Link>
          <Link
            role="menuitem"
            to="/"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-brand-900/85 hover:bg-brand-50 hover:text-brand-700"
          >
            <ArrowLeftRight className="h-4 w-4" />
            Public Website
          </Link>
          <button
            type="button"
            role="menuitem"
            onClick={handleLogout}
            className="mt-1 flex w-full items-center gap-2.5 rounded-xl border-t border-brand-100 px-3 py-2.5 text-left text-sm font-semibold text-rose-600 hover:bg-rose-50"
          >
            <LogOut className="h-4 w-4" />
            Log out
          </button>
        </div>
      )}
    </div>
  );
}
