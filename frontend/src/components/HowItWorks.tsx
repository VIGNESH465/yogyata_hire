import React, { useState } from 'react'
import { motion } from 'framer-motion'
import {
  ArrowRight,
  Code2,
  Rocket,
  ScanSearch,
  Send,
  Sparkles,
  UserCheck,
} from 'lucide-react'

interface WorkflowStep {
  number: string
  title: string
  description: string
  icon: React.ElementType
  color: string
  ringColor: string
}

const STEPS: WorkflowStep[] = [
  {
    number: '01',
    title: 'Candidate Applies',
    description:
      'Applicants submit their profile and resume through a unified, streamlined portal.',
    icon: Send,
    color: 'text-cyan-300',
    ringColor: 'ring-cyan-400/35 bg-cyan-500/15',
  },
  {
    number: '02',
    title: 'AI Resume Screening',
    description:
      'Resumes are parsed and matched against role requirements, highlighting relevant skills.',
    icon: ScanSearch,
    color: 'text-sky-300',
    ringColor: 'ring-sky-400/35 bg-sky-500/15',
  },
  {
    number: '03',
    title: 'Practical Project Assessment',
    description:
      'Qualified candidates complete realistic, role-specific engineering assignments.',
    icon: Code2,
    color: 'text-blue-300',
    ringColor: 'ring-blue-400/35 bg-blue-500/15',
  },
  {
    number: '04',
    title: 'Project Evaluation',
    description:
      'AI reviews submitted projects and generates clear, structured rubric reports.',
    icon: Sparkles,
    color: 'text-indigo-300',
    ringColor: 'ring-indigo-400/35 bg-indigo-500/15',
  },
  {
    number: '05',
    title: 'Recruiter Selection',
    description:
      'Hiring teams compare structured evidence to shortlist and select top candidates.',
    icon: UserCheck,
    color: 'text-purple-300',
    ringColor: 'ring-purple-400/35 bg-purple-500/15',
  },
  {
    number: '06',
    title: 'Employee Onboarding',
    description:
      'Extend offers, manage checklists, and guide new hires smoothly into Day One.',
    icon: Rocket,
    color: 'text-cyan-200',
    ringColor: 'ring-cyan-300/35 bg-cyan-500/15',
  },
]

export const HowItWorks: React.FC = () => {
  const [activeIndex, setActiveIndex] = useState<number>(0)

  return (
    <section
      id="how-it-works"
      className="relative border-y border-white/[0.06] bg-[#070d1f]/55 py-24 sm:py-28"
    >
      {/* Ambient backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-dot-pattern opacity-35"
        style={{
          maskImage: 'radial-gradient(ellipse 75% 65% at 50% 50%, #000 35%, transparent 100%)',
          WebkitMaskImage:
            'radial-gradient(ellipse 75% 65% at 50% 50%, #000 35%, transparent 100%)',
        }}
      />

      <div className="relative mx-auto max-w-7xl px-5 sm:px-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          className="mx-auto max-w-2xl text-center"
        >
          <span className="inline-flex items-center gap-2 rounded-full border border-purple-400/25 bg-purple-500/10 px-3.5 py-1 text-xs font-medium text-purple-200">
            How It Works
          </span>
          <h2 className="mt-5 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-[2.75rem] lg:leading-[1.14]">
            From First Application to{' '}
            <span className="gradient-text">Day One Ready</span>
          </h2>
          <p className="mt-4 text-base text-slate-400 sm:text-lg">
            A structured six-step workflow that replaces guesswork with transparent,
            evidence-backed hiring.
          </p>
        </motion.div>

        {/* Desktop 3x2 connected workflow grid */}
        <div className="relative mt-16 hidden lg:grid lg:grid-cols-3 lg:gap-x-8 lg:gap-y-12">
          {/* Subtle connecting horizontal rails */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-[62px] right-[16%] left-[16%] h-px bg-gradient-to-r from-cyan-500/35 via-blue-500/45 to-indigo-500/35"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-[126px] right-[16%] left-[16%] h-px bg-gradient-to-r from-indigo-500/35 via-purple-500/45 to-cyan-500/35"
          />

          {STEPS.map((step, index) => {
            const Icon = step.icon
            const isActive = activeIndex === index
            const showRightArrow = index !== 2 && index !== 5

            return (
              <motion.div
                key={step.number}
                initial={{ opacity: 0, y: 26 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.55, delay: index * 0.08, ease: [0.22, 1, 0.36, 1] }}
                onMouseEnter={() => setActiveIndex(index)}
                className="relative"
              >
                <div
                  className={`glass-card relative flex h-full flex-col rounded-2xl p-6 transition-all duration-300 ${
                    isActive
                      ? 'border-cyan-400/40 bg-[#0d1836]/85 shadow-[0_18px_42px_-20px_rgba(34,211,238,0.35)] -translate-y-1'
                      : 'hover:border-white/20'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div
                      className={`inline-flex h-12 w-12 items-center justify-center rounded-xl ring-1 ${step.ringColor} ${step.color} transition-transform duration-300 ${
                        isActive ? 'scale-105' : ''
                      }`}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <span
                      className={`font-mono text-xs font-semibold tracking-wider px-2.5 py-1 rounded-full border ${
                        isActive
                          ? 'border-cyan-400/40 bg-cyan-500/15 text-cyan-200'
                          : 'border-white/10 bg-white/[0.04] text-slate-400'
                      }`}
                    >
                      STEP {step.number}
                    </span>
                  </div>

                  <h3 className="mt-5 font-display text-lg font-bold text-white">
                    {step.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-300/85">
                    {step.description}
                  </p>
                </div>

                {/* Directional connector arrow between cards */}
                {showRightArrow && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute top-[50px] -right-6 z-20 flex h-6 w-6 items-center justify-center rounded-full border border-white/15 bg-[#0a132c] text-cyan-300 shadow-lg"
                  >
                    <ArrowRight className="h-3.5 w-3.5" />
                  </div>
                )}
              </motion.div>
            )
          })}
        </div>

        {/* Mobile & Tablet connected vertical timeline */}
        <div className="relative mt-14 lg:hidden">
          <div
            aria-hidden="true"
            className="absolute top-6 bottom-6 left-6 w-px bg-gradient-to-b from-cyan-400/50 via-blue-500/40 to-purple-500/50"
          />

          <div className="space-y-6">
            {STEPS.map((step, index) => {
              const Icon = step.icon
              return (
                <motion.div
                  key={step.number}
                  initial={{ opacity: 0, x: -16 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true, amount: 0.25 }}
                  transition={{ duration: 0.5, delay: index * 0.05, ease: [0.22, 1, 0.36, 1] }}
                  className="relative flex items-start gap-5 pl-0"
                >
                  <div
                    className={`relative z-10 flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ring-1 backdrop-blur-md ${step.ringColor} ${step.color}`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>

                  <div className="glass-card flex-1 rounded-2xl p-5">
                    <span className="font-mono text-[11px] font-semibold tracking-wider text-cyan-300">
                      STEP {step.number}
                    </span>
                    <h3 className="mt-1 font-display text-lg font-bold text-white">
                      {step.title}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-300/90">
                      {step.description}
                    </p>
                  </div>
                </motion.div>
              )
            })}
          </div>
        </div>
      </div>
    </section>
  )
}
