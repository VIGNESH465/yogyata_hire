import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Menu, X, ArrowRight, Sparkles } from 'lucide-react';
import { BrandLogo } from '../ui/BrandLogo';

const NAV_LINKS = [
  { label: 'Home', href: '#home' },
  { label: 'Features', href: '#features' },
  { label: 'How It Works', href: '#how-it-works' },
  { label: 'For Recruiters', href: '#solutions' },
  { label: 'For Candidates', href: '#solutions' },
];

export function PublicNavbar() {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="sticky top-0 z-40">
      {/* Announcement Banner — inspired by Wrike top bar */}
      <div className="flex min-h-[40px] items-center justify-center gap-2.5 bg-brand-50 px-4 py-1.5 text-center text-xs font-medium text-brand-900 sm:text-sm">
        <Sparkles className="h-3.5 w-3.5 shrink-0 text-brand-600" aria-hidden="true" />
        <span>
          Structured AI-assisted recruitment from job posting to employee onboarding.
        </span>
        <a
          href="#lifecycle"
          className="hidden items-center gap-1 border-b border-brand-600 font-semibold text-brand-700 hover:text-brand-900 sm:inline-flex"
        >
          Explore workflow
          <ArrowRight className="h-3 w-3" />
        </a>
      </div>

      {/* Main Sticky Header */}
      <header className="border-b border-brand-100/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-8">
            <Link to="/" aria-label="Yogyata home" className="shrink-0">
              <BrandLogo size="md" />
            </Link>

            <nav aria-label="Primary navigation" className="hidden items-center gap-1 lg:flex">
              {NAV_LINKS.map((item) => (
                <a
                  key={item.label}
                  href={item.href}
                  className="rounded-lg px-3.5 py-2 text-sm font-semibold text-brand-900/80 transition-colors hover:bg-brand-50 hover:text-brand-700"
                >
                  {item.label}
                </a>
              ))}
            </nav>
          </div>

          <div className="hidden items-center gap-2.5 sm:flex">
            <Link
              to="/login"
              className="rounded-xl px-4 py-2 text-sm font-semibold text-brand-900 transition-colors hover:bg-brand-50 hover:text-brand-700"
            >
              Login
            </Link>
            <Link
              to="/register/candidate"
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-brand-600/25 transition-all hover:bg-brand-700 hover:shadow-md"
            >
              Get Started
            </Link>
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileOpen}
            className="grid h-10 w-10 place-items-center rounded-xl border border-brand-200 text-brand-900 hover:bg-brand-50 lg:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {/* Mobile Menu */}
        {mobileOpen && (
          <div className="border-t border-brand-100 bg-white px-4 pb-5 pt-3 shadow-lg lg:hidden">
            <nav className="flex flex-col gap-1">
              {NAV_LINKS.map((item) => (
                <a
                  key={item.label}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl px-3.5 py-2.5 text-sm font-semibold text-brand-900 hover:bg-brand-50 hover:text-brand-700"
                >
                  {item.label}
                </a>
              ))}
            </nav>
            <div className="mt-4 flex flex-col gap-2.5 border-t border-brand-100 pt-4 sm:hidden">
              <Link
                to="/login"
                onClick={() => setMobileOpen(false)}
                className="btn-secondary w-full justify-center"
              >
                Login
              </Link>
              <Link
                to="/register/candidate"
                onClick={() => setMobileOpen(false)}
                className="btn w-full justify-center"
              >
                Get Started
              </Link>
            </div>
          </div>
        )}
      </header>
    </div>
  );
}
