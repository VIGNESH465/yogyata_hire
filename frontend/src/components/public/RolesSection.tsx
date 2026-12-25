import { Link } from 'react-router-dom';
import { ArrowRight, Check, Users } from 'lucide-react';
import { USER_ROLES } from '../../data/publicContent';

export function RolesSection() {
  return (
    <section
      id="roles"
      aria-labelledby="roles-heading"
      className="scroll-mt-24 border-y border-brand-100/70 bg-brand-50/40 py-20 sm:py-24"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-3xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-brand-200 bg-white px-3.5 py-1 text-xs font-bold uppercase tracking-[0.14em] text-brand-700">
            <Users className="h-3.5 w-3.5" />
            Who it&rsquo;s for
          </span>
          <h2
            id="roles-heading"
            className="mt-5 font-display text-3xl font-extrabold tracking-tight text-brand-950 sm:text-4xl"
          >
            Two roles. One connected hiring workflow.
          </h2>
          <p className="mt-4 text-base leading-relaxed text-brand-900/65 sm:text-lg">
            Yogyata keeps recruiter and candidate experiences separate, giving each side
            exactly what it needs at every stage.
          </p>
        </div>

        <div className="mt-12 grid gap-6 lg:grid-cols-2">
          {USER_ROLES.map((role, index) => {
            const Icon = role.icon;

            return (
              <article
                key={role.id}
                className="flex flex-col rounded-3xl border border-brand-100 bg-white p-6 shadow-soft sm:p-8"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-brand-50 text-brand-600">
                      <Icon className="h-6 w-6" />
                    </span>
                    <div>
                      <h3 className="font-display text-xl font-extrabold tracking-tight text-brand-950 sm:text-2xl">
                        {role.label}
                      </h3>
                      <p className="mt-0.5 text-sm font-semibold text-brand-600">
                        {role.audience}
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full bg-brand-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-brand-600">
                    0{index + 1}
                  </span>
                </div>

                <p className="mt-4 text-sm leading-relaxed text-brand-900/60">{role.tagline}</p>

                <ul className="mt-6 flex-1 divide-y divide-brand-100 border-y border-brand-100">
                  {role.items.map((item) => (
                    <li key={item.title} className="flex items-start gap-3 py-3.5">
                      <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-brand-50 text-brand-600">
                        <Check className="h-3 w-3" strokeWidth={3} />
                      </span>
                      <div>
                        <p className="text-sm font-bold text-brand-950">{item.title}</p>
                        <p className="mt-1 text-[13px] leading-relaxed text-brand-900/60">
                          {item.description}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>

                <Link to={role.ctaTo} className="btn mt-7 w-full justify-center py-3">
                  {role.ctaLabel}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
