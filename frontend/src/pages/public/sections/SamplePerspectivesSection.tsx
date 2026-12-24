import { Quote } from 'lucide-react';

const SAMPLE_QUOTES = [
  {
    roleLabel: 'Sample Recruiter Perspective',
    quote:
      '“Placeholder review: Having resume screening, practical ZIP reviews, and final decisions in one structured dashboard helps hiring panels compare candidates consistently.”',
    author: 'Sample Hiring Lead',
    context: 'Placeholder — Illustrative Demo Card',
  },
  {
    roleLabel: 'Sample Candidate Perspective',
    quote:
      '“Placeholder review: Being able to see every stage of my application, upload a real project, and read structured evaluation feedback makes the process far more transparent.”',
    author: 'Sample Applicant Profile',
    context: 'Placeholder — Illustrative Demo Card',
  },
  {
    roleLabel: 'Sample Engineering Manager Perspective',
    quote:
      '“Placeholder review: Reviewing practical assignment scorecards before interviews saves time and keeps conversations focused on real problem-solving skills.”',
    author: 'Sample Technical Reviewer',
    context: 'Placeholder — Illustrative Demo Card',
  },
];

export function SamplePerspectivesSection() {
  return (
    <section className="bg-white py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto mb-12 max-w-3xl text-center">
          <span className="inline-flex rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-amber-800">
            Sample Content / Placeholder Testimonials
          </span>
          <h2 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-brand-900 sm:text-4xl lg:text-[48px] lg:leading-[1.1]">
            How teams &amp; candidates experience Yogyata
          </h2>
          <p className="mt-4 text-sm text-brand-900/65 sm:text-base">
            These cards illustrate the testimonial layout using clearly labeled placeholder text — no fabricated customer reviews or company endorsements.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {SAMPLE_QUOTES.map((item) => (
            <article
              key={item.roleLabel}
              className="flex flex-col justify-between rounded-[24px] border border-brand-100 bg-gradient-to-br from-brand-900 to-brand-800 p-7 text-white shadow-soft"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <Quote className="h-7 w-7 text-brand-300" aria-hidden="true" />
                  <span className="rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-brand-100">
                    Placeholder
                  </span>
                </div>
                <p className="mt-5 text-sm leading-relaxed text-brand-50/90 sm:text-base">
                  {item.quote}
                </p>
              </div>
              <div className="mt-7 border-t border-white/10 pt-4">
                <p className="font-display text-sm font-bold text-white">{item.author}</p>
                <p className="text-xs text-brand-200/75">{item.roleLabel}</p>
                <p className="mt-1 text-[11px] text-brand-300/70">{item.context}</p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
