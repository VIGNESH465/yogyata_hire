import { useEffect, useState, type MouseEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { BrandLogo } from '../ui/BrandLogo';
import { cn } from '../../utils/cn';

const SECTION_LINKS = [
  { label: 'Platform', hash: 'platform' },
  { label: 'Roles', hash: 'roles' },
  { label: 'About', hash: 'about' },
  { label: 'FAQ', hash: 'faq' },
] as const;

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2';

export function PublicNavbar() {
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [activeHash, setActiveHash] = useState('');

  const isHome = location.pathname === '/';

  /* Close the mobile menu whenever the route changes. */
  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname, location.hash]);

  /* Close the mobile menu with Escape. */
  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  /* Highlight the section currently in view on the home page. */
  useEffect(() => {
    if (!isHome) {
      setActiveHash('');
      return;
    }

    const updateActiveSection = () => {
      let current = '';
      for (const link of SECTION_LINKS) {
        const section = document.getElementById(link.hash);
        if (section && section.getBoundingClientRect().top <= 128) {
          current = link.hash;
        }
      }
      setActiveHash(current);
    };

    updateActiveSection();
    window.addEventListener('scroll', updateActiveSection, { passive: true });
    window.addEventListener('resize', updateActiveSection);
    return () => {
      window.removeEventListener('scroll', updateActiveSection);
      window.removeEventListener('resize', updateActiveSection);
    };
  }, [isHome]);

  const handleHomeClick = (event: MouseEvent<HTMLAnchorElement>) => {
    setMobileOpen(false);
    if (!isHome) return;

    /* Already on Home: return to the top instead of re-navigating. */
    event.preventDefault();
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, left: 0, behavior: reduceMotion ? 'instant' : 'smooth' });
    window.history.replaceState(window.history.state, '', '/');
    setActiveHash('');
  };

  const handleSectionClick = (event: MouseEvent<HTMLAnchorElement>, hash: string) => {
    setMobileOpen(false);
    if (!isHome) return;

    const section = document.getElementById(hash);
    if (!section) return;

    event.preventDefault();
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    section.scrollIntoView({ behavior: reduceMotion ? 'instant' : 'smooth', block: 'start' });
    window.history.replaceState(window.history.state, '', `#${hash}`);
    setActiveHash(hash);
  };

  return (
    <header className="sticky top-0 z-50 w-full border-b border-brand-100/80 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link
          to="/"
          aria-label="Yogyata home"
          className={cn('shrink-0 rounded-xl', FOCUS_RING)}
          onClick={handleHomeClick}
        >
          <BrandLogo size="md" />
        </Link>

        <nav aria-label="Primary navigation" className="hidden items-center gap-1 lg:flex">
          <Link
            to="/"
            onClick={handleHomeClick}
            aria-current={isHome && !activeHash ? 'page' : undefined}
            className={cn(
              'rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors',
              FOCUS_RING,
              isHome && !activeHash
                ? 'bg-brand-50 text-brand-700'
                : 'text-brand-900/70 hover:bg-brand-50 hover:text-brand-700',
            )}
          >
            Home
          </Link>
          {SECTION_LINKS.map((link) => {
            const active = isHome && activeHash === link.hash;
            return (
              <Link
                key={link.hash}
                to={`/#${link.hash}`}
                onClick={(event) => handleSectionClick(event, link.hash)}
                aria-current={active ? 'location' : undefined}
                className={cn(
                  'rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors',
                  FOCUS_RING,
                  active
                    ? 'bg-brand-50 text-brand-700'
                    : 'text-brand-900/70 hover:bg-brand-50 hover:text-brand-700',
                )}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 sm:gap-2.5">
          <Link
            to="/admin/dashboard"
            className={cn(
              'hidden rounded-xl px-3 py-2 text-sm font-semibold text-brand-900/70 transition-colors hover:bg-brand-50 hover:text-brand-700 md:inline-flex',
              FOCUS_RING,
            )}
          >
            Admin
          </Link>
          <Link
            to="/login"
            className={cn(
              'hidden rounded-xl px-4 py-2 text-sm font-semibold text-brand-900 transition-colors hover:bg-brand-50 hover:text-brand-700 sm:inline-flex',
              FOCUS_RING,
            )}
          >
            Sign in
          </Link>
          <Link
            to="/register/candidate"
            className={cn(
              'hidden items-center rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-brand-600/25 transition-all hover:bg-brand-700 hover:shadow-md sm:inline-flex',
              FOCUS_RING,
            )}
          >
            Get started
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen((open) => !open)}
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileOpen}
            aria-controls="public-mobile-menu"
            className={cn(
              'grid h-10 w-10 place-items-center rounded-xl border border-brand-200 text-brand-900 transition-colors hover:bg-brand-50 lg:hidden',
              FOCUS_RING,
            )}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div
          id="public-mobile-menu"
          className="border-t border-brand-100 bg-white px-4 pb-5 pt-3 shadow-lg lg:hidden"
        >
          <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
            <Link
              to="/"
              onClick={handleHomeClick}
              aria-current={isHome && !activeHash ? 'page' : undefined}
              className={cn(
                'rounded-xl px-3.5 py-3 text-sm font-semibold transition-colors',
                FOCUS_RING,
                isHome && !activeHash
                  ? 'bg-brand-50 text-brand-700'
                  : 'text-brand-900 hover:bg-brand-50 hover:text-brand-700',
              )}
            >
              Home
            </Link>
            {SECTION_LINKS.map((link) => {
              const active = isHome && activeHash === link.hash;
              return (
                <Link
                  key={link.hash}
                  to={`/#${link.hash}`}
                  onClick={(event) => handleSectionClick(event, link.hash)}
                  aria-current={active ? 'location' : undefined}
                  className={cn(
                    'rounded-xl px-3.5 py-3 text-sm font-semibold transition-colors',
                    FOCUS_RING,
                    active
                      ? 'bg-brand-50 text-brand-700'
                      : 'text-brand-900 hover:bg-brand-50 hover:text-brand-700',
                  )}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          <div className="mt-3 flex flex-col gap-2.5 border-t border-brand-100 pt-4">
            <Link
              to="/login"
              onClick={() => setMobileOpen(false)}
              className="btn-secondary w-full justify-center py-3"
            >
              Sign in
            </Link>
            <Link
              to="/register/candidate"
              onClick={() => setMobileOpen(false)}
              className="btn w-full justify-center py-3"
            >
              Get started
            </Link>
            <Link
              to="/admin/dashboard"
              onClick={() => setMobileOpen(false)}
              className="rounded-xl py-2 text-center text-xs font-semibold text-brand-900/65 hover:bg-brand-50 hover:text-brand-700"
            >
              Admin portal sign in
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
