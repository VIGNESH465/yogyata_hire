import { Link } from 'react-router-dom';
import { ArrowRight, Check, User, Briefcase } from 'lucide-react';

const CANDIDATE_ITEMS = [
  'Discover opportunities tailored to your skills',
  'Apply for jobs with structured profiles and resumes',
  'Track applications stage by stage',
  'Complete practical project assessments',
  'View evaluation reports and feedback',
  'Manage job offers and onboarding documents',
];

const RECRUITER_ITEMS = [
  'Publish and manage job openings cleanly',
  'Manage applicants with smart search and filters',
  'Review AI resume screening insights',
  'Create assessments and assign to candidates',
  'Evaluate project submissions with scorecards',
  'Select candidates and finalize hiring decisions',
  'Manage offers and onboarding checklists',
];

export function SolutionsSection() {
  return (
    <section id="solutions" className="bg-white py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto mb-12 max-w-3xl text-center">
          <h2 className="font-display text-3xl font-extrabold tracking-tight text-brand-900 sm:text-4xl lg:text-[48px] lg:leading-[1.1]">
            Dedicated experiences for both sides of hiring
          </h2>
          <p className="mt-4 text-base text-brand-900/70 sm:text-lg">
            Candidates and recruiters work inside role-separated portals designed around their exact responsibilities.
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          {/* For Candidates */}
          <article className="group flex flex-col justify-between rounded-[24px] border-2 border-surface-muted bg-surface-muted p-8 transition-all duration-200 hover:border-brand-400 hover:bg-white hover:shadow-card sm:p-10">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider text-brand-700 shadow-sm">
                <User className="h-3.5 w-3.5" />
                For Candidates
              </span>
              <h3 className="mt-5 font-display text-2xl font-extrabold text-brand-900 sm:text-3xl">
                Showcase real work and stay informed
              </h3>
              <ul className="mt-6 space-y-3">
                {CANDIDATE_ITEMS.map((item) => (
                  <li key={item} className="flex items-start gap-3 text-sm text-brand-900/80 sm:text-base">
                    <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-brand-100 text-brand-700">
                      <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="mt-8 flex flex-wrap items-center gap-4 pt-2">
              <Link to="/register/candidate" className="btn">
                Create Candidate Account
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link to="/login" className="link text-sm">
                Candidate Login
              </Link>
            </div>
          </article>

          {/* For Recruiters */}
          <article className="group flex flex-col justify-between rounded-[24px] border-2 border-brand-900/5 bg-gradient-to-br from-brand-900 to-brand-800 p-8 text-white shadow-soft transition-all duration-200 hover:shadow-lift sm:p-10">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider text-brand-100">
                <Briefcase className="h-3.5 w-3.5" />
                For Recruiters
              </span>
              <h3 className="mt-5 font-display text-2xl font-extrabold sm:text-3xl">
                Manage every stage with clarity
              </h3>
              <ul className="mt-6 space-y-3">
                {RECRUITER_ITEMS.map((item) => (
                  <li key={item} className="flex items-start gap-3 text-sm text-brand-50/90 sm:text-base">
                    <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-white/15 text-brand-200">
                      <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="mt-8 flex flex-wrap items-center gap-4 pt-2">
              <Link
                to="/register/recruiter"
                className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-bold text-brand-900 shadow-sm transition-colors hover:bg-brand-50"
              >
                Request Recruiter Access
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link to="/login" className="text-sm font-semibold text-brand-100 underline-offset-4 hover:text-white hover:underline">
                Recruiter Login
              </Link>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
