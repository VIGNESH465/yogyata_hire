import { Link } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { BrandLogo } from '../ui/BrandLogo';

const FOOTER_COLUMNS = [
  {
    title: 'Platform',
    links: [
      { label: 'Platform overview', to: '/#platform' },
      { label: 'User roles', to: '/#roles' },
      { label: 'About Yogyata', to: '/#about' },
      { label: 'FAQ', to: '/#faq' },
    ],
  },
  {
    title: 'Access',
    links: [
      { label: 'Sign in', to: '/login' },
      { label: 'Create candidate account', to: '/register/candidate' },
      { label: 'Request recruiter access', to: '/register/recruiter' },
    ],
  },
];

export function PublicFooter() {
  return (
    <footer className="relative overflow-hidden bg-brand-950 text-white">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 right-0 h-72 w-72 rounded-full bg-brand-500/10 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-40 left-1/4 h-80 w-80 rounded-full bg-sky-400/10 blur-3xl"
      />

      <div className="relative mx-auto max-w-7xl px-4 pb-10 pt-14 sm:px-6 sm:pt-16 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-12 lg:gap-8">
          <div className="lg:col-span-5">
            <Link
              to="/"
              aria-label="Yogyata home"
              className="inline-block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-300 focus-visible:ring-offset-4 focus-visible:ring-offset-brand-950"
            >
              <BrandLogo dark size="md" />
            </Link>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-brand-100/70">
              An end-to-end, AI-powered recruitment and onboarding platform built around
              merit-based hiring, practical project assessments, and structured induction.
            </p>
            <p className="mt-5 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-brand-100/70">
              <ShieldCheck className="h-3.5 w-3.5 text-brand-300" />
              Role-based access · Candidate, Recruiter &amp; Admin
            </p>
          </div>

          <nav
            aria-label="Footer navigation"
            className="grid grid-cols-2 gap-8 sm:gap-12 lg:col-span-6 lg:col-start-7"
          >
            {FOOTER_COLUMNS.map((column) => (
              <div key={column.title}>
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-200/55">
                  {column.title}
                </p>
                <ul className="mt-4 space-y-3">
                  {column.links.map((link) => (
                    <li key={link.label}>
                      <Link
                        to={link.to}
                        className="rounded text-sm text-brand-50/75 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-300"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>

        <div className="mt-12 flex flex-col gap-2 border-t border-white/10 pt-6 text-xs text-brand-200/55 sm:flex-row sm:items-center sm:justify-between">
          <p>© 2026 Yogyata. All rights reserved.</p>
          <p>Candidate, Recruiter &amp; Administrator portals</p>
        </div>
      </div>
    </footer>
  );
}
