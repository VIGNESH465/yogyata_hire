import {
  Briefcase,
  Users,
  ScanSearch,
  ClipboardList,
  Code2,
  Mic,
  Gift,
  UserCheck,
} from 'lucide-react';

const FEATURES = [
  {
    title: 'Job management',
    desc: 'Create, edit, publish, and close openings with clear skill tags, eligibility, and application deadlines.',
    icon: Briefcase,
  },
  {
    title: 'Applicant tracking',
    desc: 'Search, filter, and inspect candidate progress through every stage of your hiring funnel.',
    icon: Users,
  },
  {
    title: 'Resume screening',
    desc: 'Review extracted skills, job alignment scores, strengths, and gaps side by side.',
    icon: ScanSearch,
  },
  {
    title: 'Assessment management',
    desc: 'Design practical tasks with clear deliverables, deadlines, and candidate assignment tracking.',
    icon: ClipboardList,
  },
  {
    title: 'Project evaluation',
    desc: 'Inspect uploaded project archives with criterion-wise scorecards and technical feedback notes.',
    icon: Code2,
  },
  {
    title: 'Interview management',
    desc: 'Configure AI interview focus areas, track candidate status, and read structured response reports.',
    icon: Mic,
  },
  {
    title: 'Offer management',
    desc: 'Generate structured offers, specify joining timelines, and monitor candidate accept/decline responses.',
    icon: Gift,
  },
  {
    title: 'Onboarding',
    desc: 'Guide selected hires through document uploads, checklist tasks, and verification progress.',
    icon: UserCheck,
  },
];

export function RecruitmentFeaturesSection() {
  return (
    <section className="bg-surface-subtle py-20 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto mb-12 max-w-3xl text-center">
          <h2 className="font-display text-3xl font-extrabold tracking-tight text-brand-900 sm:text-4xl lg:text-[48px] lg:leading-[1.1]">
            Complete toolkit for structured hiring
          </h2>
          <p className="mt-4 text-base text-brand-900/70 sm:text-lg">
            Eight tightly connected modules that carry every candidate from initial discovery to completed onboarding.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((item) => {
            const Icon = item.icon;
            return (
              <article
                key={item.title}
                className="group rounded-[20px] border-2 border-brand-100/70 bg-white p-6 transition-all duration-200 hover:-translate-y-0.5 hover:border-brand-400 hover:shadow-card"
              >
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand-50 text-brand-600 transition-colors group-hover:bg-brand-600 group-hover:text-white">
                  <Icon className="h-5 w-5" />
                </span>
                <h3 className="mt-5 font-display text-lg font-bold text-brand-900">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-brand-900/65">{item.desc}</p>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
