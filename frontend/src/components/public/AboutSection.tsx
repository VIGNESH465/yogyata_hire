import { Code2, Scale, ShieldCheck, Sparkles, UserCheck } from 'lucide-react';

const PILLARS = [
  {
    icon: Scale,
    title: 'Merit-based evaluation',
    description:
      'Candidates are assessed against defined role criteria and practical deliverables, not resumes alone.',
  },
  {
    icon: Code2,
    title: 'Proof of practical skill',
    description:
      'Shortlisted candidates build working applications with AI-assisted tools and submit their source code as .zip archives.',
  },
  {
    icon: ShieldCheck,
    title: 'AI-assisted candidate evaluation',
    description:
      'Resume summaries, rankings, and project reports give reviewers clear evidence while people stay in control of decisions.',
  },
  {
    icon: UserCheck,
    title: 'A structured path to day one',
    description:
      'Selected candidates move through offers, verification records, and pre-joining requirements in one guided onboarding flow.',
  },
];

export function AboutSection() {
  return (
    <section
      id="about"
      aria-labelledby="about-heading"
      className="scroll-mt-24 bg-white py-20 sm:py-24"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-start lg:gap-12">
          <div className="lg:col-span-5">
            <span className="inline-flex items-center gap-2 rounded-full border border-brand-200 bg-brand-50 px-3.5 py-1 text-xs font-bold uppercase tracking-[0.14em] text-brand-700">
              <Sparkles className="h-3.5 w-3.5" />
              About Yogyata
            </span>
            <h2
              id="about-heading"
              className="mt-5 font-display text-3xl font-extrabold leading-tight tracking-tight text-brand-950 sm:text-4xl"
            >
              Modernizing recruitment around{' '}
              <span className="text-brand-600">real capability.</span>
            </h2>
            <p className="mt-5 text-base leading-relaxed text-brand-900/70">
              Yogyata is an end-to-end, AI-powered recruitment and onboarding platform
              designed to streamline candidate screening, practical project assessments, and
              employee induction.
            </p>
            <p className="mt-4 text-[15px] leading-relaxed text-brand-900/65">
              We modernize the talent lifecycle through an objective, merit-based workflow.
              Instead of relying on resumes or theory alone, candidates build functional
              applications with AI-assisted workflows, submit their project archives for
              automated and human review, and move directly into structured onboarding.
            </p>

            <div className="mt-6 flex items-start gap-2.5 rounded-2xl border border-brand-100 bg-brand-50/60 px-4 py-3.5 text-sm leading-relaxed text-brand-900/70">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
              <p>
                <span className="font-semibold text-brand-950">Human-reviewed:</span> AI
                supports screening and evaluation, while reviewers stay accountable for every
                hiring decision.
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:col-span-7">
            {PILLARS.map((pillar) => {
              const Icon = pillar.icon;

              return (
                <article
                  key={pillar.title}
                  className="rounded-2xl border border-brand-100 bg-white p-5 shadow-soft sm:p-6"
                >
                  <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand-50 text-brand-600">
                    <Icon className="h-5 w-5" />
                  </span>
                  <h3 className="mt-4 font-display text-lg font-extrabold tracking-tight text-brand-950">
                    {pillar.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-brand-900/65">
                    {pillar.description}
                  </p>
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
