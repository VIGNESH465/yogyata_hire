import { Link } from 'react-router-dom';
import { ShieldCheck, Scale, Code2, UserCheck, ArrowRight } from 'lucide-react';
import { PublicLayout } from '../../layouts/PublicLayout';

const PILLARS = [
  {
    icon: Scale,
    title: 'Merit-First Hiring',
    desc: 'Every applicant is evaluated against clear, role-specific criteria and practical project deliverables rather than guesswork.',
  },
  {
    icon: Code2,
    title: 'Practical Engineering Proof',
    desc: 'Candidates build functional applications, package their code as .zip archives, and receive structured scorecards.',
  },
  {
    icon: ShieldCheck,
    title: 'Human-in-the-Loop AI',
    desc: 'AI screening, project insights, and interview feedback act strictly as decision support. Recruiters always make the final call.',
  },
  {
    icon: UserCheck,
    title: 'Seamless Induction',
    desc: 'Selected hires transition directly into digital offers, verification checklists, and Day 1 readiness tracking.',
  },
];

export function AboutPage() {
  return (
    <PublicLayout>
      <section className="bg-gradient-to-b from-brand-50 via-white to-white py-16 sm:py-24">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <span className="inline-flex rounded-full border border-brand-200 bg-white px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-brand-700">
            About Yogyata
          </span>
          <h1 className="mt-5 font-display text-4xl font-extrabold tracking-tight text-brand-900 sm:text-5xl">
            Modernizing recruitment around real capability
          </h1>
          <p className="mt-5 max-w-3xl text-lg leading-relaxed text-brand-900/70">
            Yogyata is an end-to-end, AI-powered recruitment, practical candidate assessment, and employee onboarding platform. It brings recruiters and job applicants together in one transparent, role-separated workspace.
          </p>

          <div className="mt-12 grid gap-6 sm:grid-cols-2">
            {PILLARS.map((item) => {
              const Icon = item.icon;
              return (
                <article key={item.title} className="yg-card p-7">
                  <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand-50 text-brand-600">
                    <Icon className="h-5 w-5" />
                  </span>
                  <h2 className="mt-4 font-display text-xl font-bold text-brand-900">{item.title}</h2>
                  <p className="mt-2 text-sm leading-relaxed text-brand-900/70">{item.desc}</p>
                </article>
              );
            })}
          </div>

          <div className="mt-12 rounded-3xl bg-gradient-to-r from-brand-900 to-brand-700 p-8 text-white sm:p-10">
            <h2 className="font-display text-2xl font-extrabold sm:text-3xl">
              Explore both sides of the workflow
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-brand-100/85">
              Sign in as a candidate or recruiter to try job discovery, AI screening previews, .zip project submissions, AI interviews, offers, and onboarding checklists.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link to="/register/candidate" className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-bold text-brand-900 hover:bg-brand-50">
                Create Candidate Account
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link to="/features" className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/20">
                How It Works
              </Link>
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
