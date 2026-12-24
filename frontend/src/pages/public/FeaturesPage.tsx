import { Link } from 'react-router-dom';
import {
  FileText,
  ScanSearch,
  ClipboardList,
  Code2,
  Mic,
  CheckSquare,
  Gift,
  UserCheck,
  ArrowRight,
} from 'lucide-react';
import { PublicLayout } from '../../layouts/PublicLayout';

const STAGES = [
  { step: '01', title: 'Application & Resume Submission', desc: 'Candidates browse openings, bookmark roles, upload resumes, and submit structured applications.', icon: FileText },
  { step: '02', title: 'AI-Driven Resume Shortlisting', desc: 'Highlights matched skills, missing requirements, match percentages, and actionable feedback.', icon: ScanSearch },
  { step: '03', title: 'Practical Assessment Brief', desc: 'Recruiters assign real-world engineering briefs with clear criteria and deadlines.', icon: ClipboardList },
  { step: '04', title: '.zip Project Evaluation', desc: 'Candidates submit packaged .zip source archives for structured scorecards and manual review.', icon: Code2 },
  { step: '05', title: 'AI-Led Interview', desc: 'Interactive interview flow capturing responses, transcripts, and communication/technical insights.', icon: Mic },
  { step: '06', title: 'Hiring Decisions', desc: 'Recruiters compare candidates side-by-side and record shortlist, selection, or rejection decisions.', icon: CheckSquare },
  { step: '07', title: 'Digital Offer Management', desc: 'Create offers, share compensation terms, and track candidate accept/decline responses.', icon: Gift },
  { step: '08', title: 'Structured Onboarding', desc: 'Selected hires complete checklists and upload verification records before Day 1.', icon: UserCheck },
];

export function FeaturesPage() {
  return (
    <PublicLayout>
      <section className="bg-gradient-to-b from-brand-50 via-white to-white py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl">
            <span className="inline-flex rounded-full border border-brand-200 bg-white px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-brand-700">
              Features &amp; How It Works
            </span>
            <h1 className="mt-5 font-display text-4xl font-extrabold tracking-tight text-brand-900 sm:text-5xl">
              From first application to Day 1 onboarding
            </h1>
            <p className="mt-4 text-lg text-brand-900/70">
              Eight tightly connected frontend modules designed for clear candidate communication and objective recruiter decisions.
            </p>
          </div>

          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {STAGES.map((stage) => {
              const Icon = stage.icon;
              return (
                <article key={stage.step} className="yg-card-hover flex flex-col p-6">
                  <div className="flex items-center justify-between">
                    <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-600">
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="font-display text-xs font-extrabold text-brand-400">
                      STEP {stage.step}
                    </span>
                  </div>
                  <h2 className="mt-4 font-display text-base font-bold text-brand-900">{stage.title}</h2>
                  <p className="mt-2 text-xs leading-relaxed text-brand-900/65">{stage.desc}</p>
                </article>
              );
            })}
          </div>

          <div className="mt-12 flex flex-wrap gap-3">
            <Link to="/login" className="btn">
              Launch Interactive Demo
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link to="/" className="btn-secondary">
              Back to Home
            </Link>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
