import { ShieldCheck, Eye, Lock, Scale, Layers, FileCheck } from 'lucide-react';

const PRINCIPLES = [
  { label: 'Role Separation', desc: 'Distinct candidate & recruiter routes', icon: Lock },
  { label: 'Decision Support', desc: 'AI assists; humans decide hiring', icon: Scale },
  { label: 'Evidence First', desc: 'Practical project evaluation rubrics', icon: FileCheck },
  { label: 'Clear Transparency', desc: 'Status timelines for every stage', icon: Eye },
  { label: 'Modular Workflow', desc: 'Ready for FastAPI & PostgreSQL', icon: Layers },
  { label: 'Privacy Aware', desc: 'Minimal data & verified recruiter access', icon: ShieldCheck },
];

export function TrustPrinciplesSection() {
  return (
    <section id="trust" className="border-t border-white/10 bg-surface-dark pb-20 pt-8 text-white sm:pb-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <p className="mb-8 text-center text-xs font-bold uppercase tracking-[0.16em] text-brand-200/60">
          Platform Principles &amp; Trust Architecture
        </p>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
          {PRINCIPLES.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.label}
                className="flex flex-col items-center rounded-2xl border border-white/10 bg-white/[0.04] p-5 text-center transition-colors hover:border-brand-400/40 hover:bg-white/[0.08]"
              >
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-600/30 text-brand-200">
                  <Icon className="h-5 w-5" />
                </span>
                <p className="mt-3 text-sm font-bold text-white">{item.label}</p>
                <p className="mt-1 text-xs leading-relaxed text-brand-100/65">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
