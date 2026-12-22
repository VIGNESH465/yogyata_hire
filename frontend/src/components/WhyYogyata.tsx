import React from 'react'
import { motion } from 'framer-motion'
import {
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Layers,
  Rocket,
  Target,
  TrendingUp,
} from 'lucide-react'

const VALUE_POINTS = [
  {
    title: 'Practical skill-based hiring.',
    detail: 'Assess real engineering ability instead of relying on keywords alone.',
    icon: Target,
    iconColor: 'text-cyan-300',
    iconBg: 'bg-cyan-500/15 ring-cyan-400/30',
  },
  {
    title: 'Reduced manual screening effort.',
    detail: 'Surface top-matching candidates quickly with intelligent resume analysis.',
    icon: Clock,
    iconColor: 'text-sky-300',
    iconBg: 'bg-sky-500/15 ring-sky-400/30',
  },
  {
    title: 'Structured candidate evaluation.',
    detail: 'Compare every submission consistently using clear rubric-based reports.',
    icon: ClipboardCheck,
    iconColor: 'text-blue-300',
    iconBg: 'bg-blue-500/15 ring-blue-400/30',
  },
  {
    title: 'Centralized recruitment workflow.',
    detail: 'Keep screening, assessments, reviews, and selection inside one hub.',
    icon: Layers,
    iconColor: 'text-indigo-300',
    iconBg: 'bg-indigo-500/15 ring-indigo-400/30',
  },
  {
    title: 'Simplified onboarding.',
    detail: 'Transition selected hires smoothly from offer acceptance to Day One.',
    icon: Rocket,
    iconColor: 'text-purple-300',
    iconBg: 'bg-purple-500/15 ring-purple-400/30',
  },
]

const PIPELINE_BARS = [
  { stage: 'Applied', count: '148', height: '100%', gradient: 'from-cyan-400 to-blue-500' },
  { stage: 'Screened', count: '64', height: '72%', gradient: 'from-sky-400 to-blue-500' },
  { stage: 'Assessed', count: '28', height: '50%', gradient: 'from-blue-400 to-indigo-500' },
  { stage: 'Evaluated', count: '14', height: '36%', gradient: 'from-indigo-400 to-purple-500' },
  { stage: 'Selected', count: '6', height: '22%', gradient: 'from-purple-400 to-cyan-400' },
]

const CANDIDATE_ROWS = [
  {
    initials: 'AS',
    name: 'Ananya Sharma',
    role: 'Frontend Engineer',
    score: '94',
    status: 'Offer Ready',
    statusColor: 'text-emerald-300 bg-emerald-500/10 ring-emerald-400/25',
  },
  {
    initials: 'RV',
    name: 'Rohan Verma',
    role: 'Backend Engineer',
    score: '91',
    status: 'Evaluated',
    statusColor: 'text-cyan-300 bg-cyan-500/10 ring-cyan-400/25',
  },
  {
    initials: 'PK',
    name: 'Priya Kulkarni',
    role: 'Full-Stack Developer',
    score: '88',
    status: 'In Review',
    statusColor: 'text-purple-300 bg-purple-500/10 ring-purple-400/25',
  },
]

export const WhyYogyata: React.FC = () => {
  return (
    <section id="about" className="relative overflow-hidden py-24 sm:py-28">
      {/* Ambient glows */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/3 right-0 -z-10 h-[480px] w-[480px] rounded-full bg-purple-600/12 blur-[130px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 left-0 -z-10 h-[420px] w-[420px] rounded-full bg-cyan-500/10 blur-[130px]"
      />

      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="grid items-center gap-14 lg:grid-cols-12 lg:gap-12">
          {/* Left Column: Value Copy & Highlights */}
          <div className="lg:col-span-5">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            >
              <span className="inline-flex items-center gap-2 rounded-full border border-cyan-400/25 bg-cyan-500/10 px-3.5 py-1 text-xs font-medium text-cyan-200">
                Why Choose Yogyata?
              </span>
              <h2 className="mt-5 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl lg:leading-[1.15]">
                Built for Clarity, Fairness, and{' '}
                <span className="gradient-text">Real Signal</span>
              </h2>
              <p className="mt-4 text-base leading-relaxed text-slate-400">
                Yogyata unifies screening, project-based validation, and onboarding so
                recruiters can focus on people—not repetitive paperwork.
              </p>
            </motion.div>

            <ul className="mt-8 space-y-3.5">
              {VALUE_POINTS.map((point, index) => {
                const Icon = point.icon
                return (
                  <motion.li
                    key={point.title}
                    initial={{ opacity: 0, x: -18 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true, amount: 0.25 }}
                    transition={{
                      duration: 0.5,
                      delay: index * 0.07,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    className="group flex items-start gap-3.5 rounded-xl border border-white/[0.06] bg-white/[0.025] p-3.5 transition-colors duration-200 hover:border-cyan-400/25 hover:bg-white/[0.05]"
                  >
                    <div
                      className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ring-1 ${point.iconBg} ${point.iconColor}`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div>
                      <h3 className="font-display text-sm font-semibold text-white sm:text-[15px]">
                        {point.title}
                      </h3>
                      <p className="mt-0.5 text-xs leading-relaxed text-slate-400 sm:text-sm">
                        {point.detail}
                      </p>
                    </div>
                  </motion.li>
                )
              })}
            </ul>
          </div>

          {/* Right Column: Custom Dashboard-Style Illustration */}
          <motion.div
            initial={{ opacity: 0, y: 28, scale: 0.97 }}
            whileInView={{ opacity: 1, y: 0, scale: 1 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
            className="relative lg:col-span-7"
          >
            {/* Outer aura */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -inset-4 -z-10 rounded-3xl bg-gradient-to-tr from-cyan-500/15 via-blue-600/15 to-purple-600/20 blur-2xl"
            />

            <div className="glass-panel gradient-border overflow-hidden rounded-2xl">
              {/* Window Top Bar */}
              <div className="flex items-center justify-between border-b border-white/[0.08] bg-[#060b1c]/90 px-5 py-3.5">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-400/75" />
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-400/75" />
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/75" />
                </div>
                <div className="hidden sm:flex items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.03] px-3.5 py-1 font-mono text-[11px] text-slate-400">
                  <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" />
                  yogyata / hiring-overview
                </div>
                <span className="rounded-md bg-blue-500/15 px-2 py-0.5 text-[10px] font-medium text-blue-300 ring-1 ring-blue-400/25">
                  Preview
                </span>
              </div>

              {/* Dashboard Illustration Body */}
              <div className="p-5 sm:p-6">
                {/* Summary KPI Strip */}
                <div className="grid grid-cols-3 gap-3">
                  {[
                    { label: 'Active Candidates', value: '148', delta: '+18%' },
                    { label: 'Avg. Match Score', value: '86%', delta: 'Structured' },
                    { label: 'Onboarding Ready', value: '06', delta: 'This cohort' },
                  ].map((stat) => (
                    <div
                      key={stat.label}
                      className="rounded-xl border border-white/[0.07] bg-[#050a1a]/75 p-3.5"
                    >
                      <p className="text-[10px] sm:text-[11px] text-slate-400 truncate">
                        {stat.label}
                      </p>
                      <div className="mt-1.5 flex items-baseline justify-between gap-2">
                        <span className="font-display text-lg sm:text-2xl font-bold text-white">
                          {stat.value}
                        </span>
                        <span className="hidden sm:inline font-mono text-[10px] text-cyan-300">
                          {stat.delta}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Pipeline Funnel Visualization */}
                <div className="mt-5 rounded-xl border border-white/[0.07] bg-[#050a1a]/75 p-4">
                  <div className="mb-4 flex items-center justify-between">
                    <div>
                      <h4 className="font-display text-xs sm:text-sm font-semibold text-white">
                        Recruitment Pipeline Overview
                      </h4>
                      <p className="text-[11px] text-slate-400">
                        Unified view from application to final selection
                      </p>
                    </div>
                    <TrendingUp className="h-4 w-4 text-cyan-400" />
                  </div>

                  <div className="grid h-36 grid-cols-5 items-end gap-3 pt-4">
                    {PIPELINE_BARS.map((bar, idx) => (
                      <div key={bar.stage} className="flex h-full flex-col items-center justify-end gap-2">
                        <span className="font-mono text-[11px] font-medium text-slate-200">
                          {bar.count}
                        </span>
                        <div className="relative flex w-full flex-1 items-end overflow-hidden rounded-lg bg-white/[0.04]">
                          <motion.div
                            initial={{ height: 0 }}
                            whileInView={{ height: bar.height }}
                            viewport={{ once: true, amount: 0.3 }}
                            transition={{
                              duration: 0.85,
                              delay: 0.15 + idx * 0.08,
                              ease: [0.22, 1, 0.36, 1],
                            }}
                            className={`w-full rounded-t-lg bg-gradient-to-t ${bar.gradient} opacity-90`}
                          />
                        </div>
                        <span className="text-[10px] text-slate-400 truncate max-w-full">
                          {bar.stage}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Structured Candidate Evaluation Rows */}
                <div className="mt-5 rounded-xl border border-white/[0.07] bg-[#050a1a]/75 p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <h4 className="font-display text-xs sm:text-sm font-semibold text-white">
                      Evaluated Candidate Snapshot
                    </h4>
                    <span className="text-[11px] text-slate-400">AI Rubric Score</span>
                  </div>

                  <div className="space-y-2.5">
                    {CANDIDATE_ROWS.map((cand) => (
                      <div
                        key={cand.name}
                        className="flex items-center justify-between gap-3 rounded-lg border border-white/[0.06] bg-white/[0.025] px-3 py-2.5 transition-colors hover:border-white/15 hover:bg-white/[0.05]"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500/25 to-purple-500/25 text-xs font-bold text-cyan-200 ring-1 ring-white/10">
                            {cand.initials}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-white sm:text-sm">
                              {cand.name}
                            </p>
                            <p className="truncate text-[11px] text-slate-400">{cand.role}</p>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-2.5 sm:gap-3">
                          <span
                            className={`hidden sm:inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-medium ring-1 ${cand.statusColor}`}
                          >
                            {cand.status}
                          </span>
                          <span className="font-mono text-xs font-semibold text-white bg-white/[0.06] px-2 py-1 rounded-md ring-1 ring-white/10">
                            {cand.score}/100
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Onboarding Progress Footer Bar */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-400/20 bg-emerald-500/[0.06] px-4 py-2.5 text-xs">
                  <span className="inline-flex items-center gap-2 font-medium text-emerald-200">
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                    Onboarding workflow synced for selected candidates
                  </span>
                  <span className="font-mono text-[11px] text-emerald-300/90">
                    All steps centralized
                  </span>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  )
}
