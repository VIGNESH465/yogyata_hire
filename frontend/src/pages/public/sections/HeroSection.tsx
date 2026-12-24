import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  PlayCircle,
  FileSearch,
  Code2,
  Mic,
  CheckCircle2,
  Sparkles,
  UserCheck,
} from 'lucide-react';

export function HeroSection() {
  return (
    <section
      id="home"
      className="relative overflow-hidden bg-white pb-16 pt-12 sm:pb-24 sm:pt-16 lg:pb-28 lg:pt-20"
    >
      <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:gap-10 lg:px-8">
        {/* Left Copy Column — Wrike-inspired crisp hierarchy */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="lg:col-span-6"
        >
          <span className="inline-flex items-center gap-2 rounded-full border border-brand-200 bg-brand-50 px-3.5 py-1.5 text-xs font-semibold text-brand-700">
            <Sparkles className="h-3.5 w-3.5 text-brand-600" />
            AI-Powered Recruitment &amp; Onboarding Platform
          </span>

          <h1 className="mt-6 font-display text-4xl font-extrabold leading-[1.08] tracking-tight text-brand-900 sm:text-5xl lg:text-[58px]">
            Hire for real skill,{' '}
            <span className="bg-gradient-to-r from-brand-700 via-brand-500 to-sky-500 bg-clip-text text-transparent">
              not just resumes
            </span>
          </h1>

          <p className="mt-5 max-w-xl text-base leading-relaxed text-brand-900/70 sm:text-lg">
            Yogyata connects recruiters and candidates inside one structured hiring platform — combining AI-assisted resume screening, practical project evaluation, AI interviews, hiring decisions, and onboarding.
          </p>

          <div className="mt-9 flex flex-wrap items-center gap-4">
            <Link
              to="/register/candidate"
              className="inline-flex min-h-[54px] items-center justify-center gap-2 rounded-xl bg-brand-600 px-7 py-3.5 text-base font-semibold text-white shadow-glow transition-all hover:bg-brand-700 active:scale-[0.99]"
            >
              Get Started
              <ArrowRight className="h-4 w-4" />
            </Link>
            <a
              href="#features"
              className="inline-flex min-h-[54px] items-center justify-center gap-2.5 px-3 py-3 text-base font-semibold text-brand-700 transition-colors hover:text-brand-900"
            >
              <PlayCircle className="h-5 w-5" />
              Explore Features
            </a>
          </div>

          <div className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-brand-900/65">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <CheckCircle2 className="h-4 w-4 text-brand-600" />
              Dedicated Candidate &amp; Recruiter Portals
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium">
              <CheckCircle2 className="h-4 w-4 text-brand-600" />
              Recruiter-in-the-Loop AI Decisions
            </span>
          </div>
        </motion.div>

        {/* Right Floating Workflow Canvas — inspired by Wrike's task-card hero art */}
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 16 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.1 }}
          className="relative lg:col-span-6"
        >
          {/* Ambient Lavender/Purple Glow */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-4 rounded-[36px] bg-[radial-gradient(circle_at_35%_30%,rgba(139,92,246,0.26),transparent_55%),radial-gradient(circle_at_75%_70%,rgba(100,50,217,0.20),transparent_55%)] blur-2xl"
          />

          <div className="relative rounded-3xl border border-brand-100 bg-gradient-to-br from-white via-brand-50/40 to-white p-5 shadow-lift sm:p-7">
            {/* Top Header Bar Mock */}
            <div className="mb-5 flex items-center justify-between gap-3 border-b border-brand-100/80 pb-4">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-brand-200" />
                <span className="h-2.5 w-2.5 rounded-full bg-brand-300" />
                <span className="h-2.5 w-2.5 rounded-full bg-brand-600" />
                <span className="ml-2 text-xs font-semibold text-brand-900/60">
                  Frontend Developer · Hiring Pipeline
                </span>
              </div>
              <span className="rounded-full bg-brand-100 px-2.5 py-0.5 text-[11px] font-bold text-brand-700">
                Sample View
              </span>
            </div>

            {/* Workflow Cards Grid */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-brand-100 bg-white p-4 shadow-soft transition-transform duration-200 hover:-translate-y-0.5">
                <div className="flex items-center gap-2.5">
                  <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-50 text-brand-600">
                    <FileSearch className="h-4.5 w-4.5" />
                  </span>
                  <div>
                    <p className="text-xs font-bold text-brand-900">AI Resume Screening</p>
                    <p className="text-[11px] text-brand-900/55">Skill alignment insight</p>
                  </div>
                </div>
                <div className="mt-4 space-y-2">
                  <div className="flex items-center justify-between text-xs font-semibold text-brand-900">
                    <span>Match score</span>
                    <span className="text-brand-600">89%</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-brand-100">
                    <div className="h-full w-[89%] rounded-full bg-gradient-to-r from-brand-600 to-brand-400" />
                  </div>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {['React', 'TypeScript', 'Tailwind'].map((s) => (
                      <span key={s} className="rounded-full bg-brand-50 px-2 py-0.5 text-[10px] font-semibold text-brand-700">
                        {s}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-brand-100 bg-white p-4 shadow-soft transition-transform duration-200 hover:-translate-y-0.5">
                <div className="flex items-center gap-2.5">
                  <span className="grid h-9 w-9 place-items-center rounded-xl bg-sky-50 text-sky-600">
                    <Code2 className="h-4.5 w-4.5" />
                  </span>
                  <div>
                    <p className="text-xs font-bold text-brand-900">Project Evaluation</p>
                    <p className="text-[11px] text-brand-900/55">ZIP submission review</p>
                  </div>
                </div>
                <div className="mt-4 space-y-2">
                  <div className="flex justify-between text-[11px] text-brand-900/70">
                    <span>Requirements</span>
                    <span className="font-bold text-brand-900">90/100</span>
                  </div>
                  <div className="flex justify-between text-[11px] text-brand-900/70">
                    <span>Code structure</span>
                    <span className="font-bold text-brand-900">88/100</span>
                  </div>
                  <div className="flex justify-between text-[11px] text-brand-900/70">
                    <span>Documentation</span>
                    <span className="font-bold text-brand-900">74/100</span>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-brand-100 bg-white p-4 shadow-soft transition-transform duration-200 hover:-translate-y-0.5">
                <div className="flex items-center gap-2.5">
                  <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-50 text-brand-600">
                    <Mic className="h-4.5 w-4.5" />
                  </span>
                  <div>
                    <p className="text-xs font-bold text-brand-900">AI Interview</p>
                    <p className="text-[11px] text-brand-900/55">Structured Q&amp;A notes</p>
                  </div>
                </div>
                <p className="mt-3 rounded-xl bg-brand-50/70 p-2.5 text-[11px] leading-relaxed text-brand-900/75">
                  “Explains React state separation clearly and anticipates loading/error states.”
                </p>
              </div>

              <div className="rounded-2xl border border-brand-200 bg-gradient-to-br from-brand-900 to-brand-700 p-4 text-white shadow-soft">
                <div className="flex items-center gap-2.5">
                  <span className="grid h-9 w-9 place-items-center rounded-xl bg-white/15">
                    <UserCheck className="h-4.5 w-4.5 text-brand-100" />
                  </span>
                  <div>
                    <p className="text-xs font-bold">Offer &amp; Onboarding</p>
                    <p className="text-[11px] text-brand-100/80">Ready for Day 1</p>
                  </div>
                </div>
                <div className="mt-4 flex items-center justify-between text-xs">
                  <span className="text-brand-100/85">Checklist progress</span>
                  <span className="font-bold">4 / 6 done</span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/20">
                  <div className="h-full w-2/3 rounded-full bg-brand-300" />
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
