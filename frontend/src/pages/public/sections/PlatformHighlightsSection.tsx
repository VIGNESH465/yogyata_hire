import { Sparkles, ClipboardCheck, FolderGit2, UserCheck, ShieldCheck, Layers } from 'lucide-react';

const HIGHLIGHTS = [
  { label: 'AI-powered recruitment', icon: Sparkles },
  { label: 'Structured candidate assessment', icon: ClipboardCheck },
  { label: 'Practical project evaluation', icon: FolderGit2 },
  { label: 'Simplified onboarding', icon: UserCheck },
  { label: 'Role-separated portals', icon: ShieldCheck },
  { label: 'End-to-end hiring pipeline', icon: Layers },
];

export function PlatformHighlightsSection() {
  const repeated = [...HIGHLIGHTS, ...HIGHLIGHTS];
  return (
    <section aria-label="Platform highlights" className="bg-white pb-20 pt-2 sm:pb-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <p className="mb-5 text-center text-xs font-bold uppercase tracking-[0.16em] text-brand-900/50">
          Built around four pillars of fair, modern hiring
        </p>

        <div className="yg-marquee-wrapper relative overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 z-10 w-20 bg-gradient-to-r from-white to-transparent"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 z-10 w-20 bg-gradient-to-l from-white to-transparent"
          />

          <div className="yg-marquee-track gap-4">
            {repeated.map((item, idx) => {
              const Icon = item.icon;
              return (
                <div
                  key={`${item.label}-${idx}`}
                  className="flex items-center gap-2.5 whitespace-nowrap rounded-full border border-brand-100 bg-surface-muted px-5 py-3 text-sm font-semibold text-brand-900"
                >
                  <Icon className="h-4 w-4 text-brand-600" aria-hidden="true" />
                  <span>{item.label}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
