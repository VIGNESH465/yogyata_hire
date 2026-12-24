import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, ShieldCheck } from 'lucide-react';
import { BrandLogo } from '../components/ui/BrandLogo';

const HIGHLIGHTS = [
  'Structured hiring from job creation to onboarding',
  'Practical project submissions with clear evaluation scorecards',
  'AI assists screening — recruiters make every final decision',
  'Strict role separation between candidates and recruiters',
];

export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-screen bg-white lg:grid-cols-12">
      {/* Left Brand Panel */}
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-brand-950 via-brand-900 to-brand-700 p-12 text-white lg:col-span-5 lg:flex">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-brand-400/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-16 h-80 w-80 rounded-full bg-sky-400/25 blur-3xl"
        />

        <div className="relative z-10">
          <Link to="/" aria-label="Yogyata home" className="inline-block">
            <BrandLogo dark size="lg" />
          </Link>
        </div>

        <div className="relative z-10 max-w-md">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-1 text-xs font-semibold text-brand-100">
            <ShieldCheck className="h-3.5 w-3.5" />
            AI-Powered Recruitment &amp; Onboarding
          </span>
          <h2 className="mt-5 font-display text-3xl font-extrabold leading-tight xl:text-4xl">
            From first application to first day at work.
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-brand-100/80">
            Yogyata connects candidates and hiring teams inside one calm, structured workspace built for fair skill-first evaluation.
          </p>
          <ul className="mt-8 space-y-3">
            {HIGHLIGHTS.map((item) => (
              <li key={item} className="flex items-start gap-2.5 text-sm text-brand-50/90">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand-300" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative z-10 text-xs text-brand-200/65">
          Frontend demo preview · Prepared for FastAPI backend integration
        </p>
      </aside>

      {/* Right Form Panel */}
      <main className="flex flex-col items-center justify-center px-5 py-10 sm:px-8 lg:col-span-7">
        <div className="mb-8 lg:hidden">
          <Link to="/" aria-label="Yogyata home">
            <BrandLogo size="md" />
          </Link>
        </div>
        <div className="w-full max-w-md">{children}</div>
      </main>
    </div>
  );
}
