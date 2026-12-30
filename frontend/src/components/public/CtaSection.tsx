import { Link } from 'react-router-dom';
import { ArrowRight, Sparkles } from 'lucide-react';

export function CtaSection() {
  return (
    <section aria-labelledby="cta-heading" className="bg-white py-16 sm:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-950 via-brand-900 to-brand-700 px-6 py-12 text-white shadow-lift sm:px-10 sm:py-14 lg:px-14">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-sky-400/20 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-28 left-1/4 h-72 w-72 rounded-full bg-brand-400/20 blur-3xl"
          />

          <div className="relative grid gap-9 lg:grid-cols-[1.25fr_0.9fr] lg:items-center lg:gap-12">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-1 text-xs font-semibold text-brand-100">
                <Sparkles className="h-3.5 w-3.5" />
                Start with Yogyata
              </span>
              <h2
                id="cta-heading"
                className="mt-5 max-w-xl font-display text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl"
              >
                Experience merit-based hiring with Yogyata.
              </h2>
              <p className="mt-4 max-w-xl text-sm leading-relaxed text-brand-100/80 sm:text-base">
                Screen resumes, evaluate real project work, and onboard selected candidates
                in one connected workflow.
              </p>
            </div>

            <div className="flex flex-col gap-3">
              <Link
                to="/register/candidate"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-5 py-3.5 text-sm font-bold text-brand-900 shadow-sm transition-colors hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-brand-900"
              >
                Create candidate account
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/register/recruiter"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/5 px-5 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-brand-900"
              >
                Request recruiter access
              </Link>
              <p className="mt-1 text-center text-xs text-brand-100/70">
                Already have an account?{' '}
                <Link
                  to="/login"
                  className="rounded font-semibold text-white underline decoration-white/40 underline-offset-4 transition-colors hover:decoration-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
                >
                  Sign in
                </Link>
                <span aria-hidden="true" className="mx-2 text-white/35">·</span>
                <Link
                  to="/admin/dashboard"
                  className="rounded font-semibold text-white/90 underline decoration-white/30 underline-offset-4 transition-colors hover:text-white hover:decoration-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
                >
                  Admin portal
                </Link>
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
