import {
  Briefcase,
  Users,
  ScanSearch,
  ClipboardList,
  Code2,
  Mic,
  CheckSquare,
  Gift,
  UserCheck,
  Bell,
  BarChart3,
  FileText,
} from 'lucide-react';

const ROW_ONE = [
  { label: 'Job Posting Studio', icon: Briefcase },
  { label: 'Applicant Pipeline', icon: Users },
  { label: 'AI Resume Screening', icon: ScanSearch },
  { label: 'Assessment Builder', icon: ClipboardList },
  { label: 'ZIP Submission Hub', icon: Code2 },
  { label: 'Evaluation Scorecards', icon: BarChart3 },
];

const ROW_TWO = [
  { label: 'AI Interview Planner', icon: Mic },
  { label: 'Candidate Comparison', icon: Users },
  { label: 'Decision Audit Log', icon: CheckSquare },
  { label: 'Offer Tracker', icon: Gift },
  { label: 'Onboarding Checklists', icon: UserCheck },
  { label: 'Smart Notifications', icon: Bell },
  { label: 'Document Vault UI', icon: FileText },
];

export function WorkflowToolsSection() {
  return (
    <section className="overflow-hidden bg-white py-20 sm:py-24">
      <div className="mx-auto mb-12 max-w-3xl px-4 text-center sm:px-6">
        <h2 className="font-display text-3xl font-extrabold tracking-tight text-brand-900 sm:text-4xl lg:text-[48px] lg:leading-[1.1]">
          Every hiring workflow tool in one place
        </h2>
        <p className="mt-4 text-base text-brand-900/70 sm:text-lg">
          No brittle spreadsheets or disconnected trackers. Yogyata unifies every recruitment activity inside one cohesive workspace.
        </p>
      </div>

      {/* Dual-row drifting pills inspired by Wrike integrations section (built-in capabilities only) */}
      <div className="yg-marquee-wrapper space-y-4">
        <div className="yg-marquee-track gap-4">
          {[...ROW_ONE, ...ROW_ONE].map((item, idx) => {
            const Icon = item.icon;
            return (
              <div
                key={`r1-${idx}`}
                className="flex h-[58px] items-center gap-3 whitespace-nowrap rounded-full border-2 border-transparent bg-surface-muted px-7 text-base font-semibold text-brand-900 transition-all hover:-translate-y-1 hover:border-brand-400 hover:bg-white hover:shadow-card"
              >
                <Icon className="h-5 w-5 text-brand-600" />
                <span>{item.label}</span>
              </div>
            );
          })}
        </div>

        <div className="yg-marquee-track-reverse gap-4">
          {[...ROW_TWO, ...ROW_TWO].map((item, idx) => {
            const Icon = item.icon;
            return (
              <div
                key={`r2-${idx}`}
                className="flex h-[58px] items-center gap-3 whitespace-nowrap rounded-full border-2 border-transparent bg-surface-muted px-7 text-base font-semibold text-brand-900 transition-all hover:-translate-y-1 hover:border-brand-400 hover:bg-white hover:shadow-card"
              >
                <Icon className="h-5 w-5 text-sky-600" />
                <span>{item.label}</span>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
