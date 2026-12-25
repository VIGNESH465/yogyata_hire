import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { PublicNavbar } from '../components/navigation/PublicNavbar';
import { PublicFooter } from '../components/public/PublicFooter';

function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function scrollToHash(hash: string, behavior: ScrollBehavior) {
  const id = decodeURIComponent(hash.replace(/^#/, ''));
  if (!id) return;

  const target = document.getElementById(id);
  if (!target) return;

  target.scrollIntoView({ behavior, block: 'start' });
}

export function PublicLayout({ children }: { children: ReactNode }) {
  const location = useLocation();
  const { pathname, hash, key } = location;
  const lastKeyRef = useRef(key);
  const lastPathRef = useRef(pathname);

  /*
   * Let the layout own scroll positioning on public pages. This prevents the
   * browser from restoring an old mid-page scroll offset when navigating
   * between pages, which would otherwise leave the top of a page out of view.
   */
  useEffect(() => {
    if (!('scrollRestoration' in window.history)) return;

    const previous = window.history.scrollRestoration;
    window.history.scrollRestoration = 'manual';
    return () => {
      window.history.scrollRestoration = previous;
    };
  }, []);

  /*
   * Arriving on a public page (initial load or a route change) always starts
   * from the top of the page — instantly, bypassing the global smooth-scroll
   * CSS so a new page never animates in from the previous page's scroll offset.
   * If the URL includes a section hash, jump straight to that section.
   */
  useLayoutEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    if (hash) scrollToHash(hash, 'instant');
    // Run on mount only; subsequent in-page navigations are handled below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /*
   * Same-page navigation (nav links, footer links, back/forward within a page):
   * smooth-scroll to the requested section, or back to the top when no hash.
   */
  useEffect(() => {
    if (lastKeyRef.current === key) return;

    const pathChanged = lastPathRef.current !== pathname;
    lastKeyRef.current = key;
    lastPathRef.current = pathname;

    const frame = window.requestAnimationFrame(() => {
      if (pathChanged) {
        window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
        if (hash) scrollToHash(hash, 'instant');
        return;
      }

      const behavior: ScrollBehavior = prefersReducedMotion() ? 'instant' : 'smooth';
      if (hash) {
        scrollToHash(hash, behavior);
      } else {
        window.scrollTo({ top: 0, left: 0, behavior });
      }
    });

    return () => window.cancelAnimationFrame(frame);
  }, [key, pathname, hash]);

  return (
    <div className="min-h-screen bg-white text-brand-900">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-xl focus:bg-brand-600 focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to content
      </a>
      <PublicNavbar />
      <main id="main-content" tabIndex={-1} className="focus:outline-none">
        {children}
      </main>
      <PublicFooter />
    </div>
  );
}
