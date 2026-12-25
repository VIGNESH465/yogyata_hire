import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { FAQ_ITEMS } from '../../data/publicContent';
import { cn } from '../../utils/cn';

export function FaqSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <section
      id="faq"
      aria-labelledby="faq-heading"
      className="scroll-mt-24 border-y border-brand-100/70 bg-brand-50/40 py-20 sm:py-24"
    >
      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
        <div className="text-center">
          <span className="inline-flex rounded-full border border-brand-200 bg-white px-3.5 py-1 text-xs font-bold uppercase tracking-[0.14em] text-brand-700">
            Frequently asked questions
          </span>
          <h2
            id="faq-heading"
            className="mt-5 font-display text-3xl font-extrabold tracking-tight text-brand-950 sm:text-4xl"
          >
            Answers before you get started.
          </h2>
          <p className="mt-4 text-base leading-relaxed text-brand-900/65">
            Quick answers about the workflow, the two user roles, and what this frontend
            preview includes.
          </p>
        </div>

        <div className="mt-10 space-y-3">
          {FAQ_ITEMS.map((item, index) => {
            const open = openIndex === index;
            const questionId = `faq-question-${index}`;
            const answerId = `faq-answer-${index}`;

            return (
              <article
                key={item.question}
                className={cn(
                  'overflow-hidden rounded-2xl border bg-white transition-colors',
                  open ? 'border-brand-200 shadow-soft' : 'border-brand-100',
                )}
              >
                <h3>
                  <button
                    type="button"
                    id={questionId}
                    aria-expanded={open}
                    aria-controls={answerId}
                    onClick={() => setOpenIndex(open ? null : index)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500 sm:px-6 sm:py-5"
                  >
                    <span className="text-sm font-bold leading-snug text-brand-950 sm:text-[15px]">
                      {item.question}
                    </span>
                    <span
                      className={cn(
                        'grid h-7 w-7 shrink-0 place-items-center rounded-full transition-colors',
                        open ? 'bg-brand-600 text-white' : 'bg-brand-50 text-brand-600',
                      )}
                    >
                      <ChevronDown
                        className={cn(
                          'h-4 w-4 transition-transform duration-200',
                          open && 'rotate-180',
                        )}
                      />
                    </span>
                  </button>
                </h3>
                <div
                  id={answerId}
                  role="region"
                  aria-labelledby={questionId}
                  aria-hidden={!open}
                  className={cn(
                    'grid transition-all duration-200 ease-out',
                    open ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0',
                  )}
                >
                  <div className="overflow-hidden">
                    <p className="px-5 pb-5 pr-12 text-sm leading-relaxed text-brand-900/65 sm:px-6 sm:pb-6 sm:pr-16">
                      {item.answer}
                    </p>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
