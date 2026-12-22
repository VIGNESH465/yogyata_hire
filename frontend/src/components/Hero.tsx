import React from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Code2,
  FileSearch,
  ShieldCheck,
  Sparkles,
  Terminal,
} from 'lucide-react'

const SKILL_SCORES = [
  { label: 'Code Architecture', value: 96, color: 'from-cyan-400 to-blue-500' },
  { label: 'Problem Solving', value: 94, color: 'from-blue-500 to-indigo-500' },
  { label: 'System Reliability', value: 91, color: 'from-indigo-400 to-purple-500' },
]

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
      delayChildren: 0.1,
    },
  },
}

const itemVariants = {
  hidden: { opacity: 0, y: 24 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.65, ease: [0.22, 1, 0.36, 1] as const },
  },
}

export const Hero: React.FC = () => {
  const scrollToFeatures = () => {
    const el = document.getElementById('features')
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  return (
    <section
      id="home"
      className="relative flex min-h-screen items-center overflow-hidden pt-28 pb-20 lg:pt-32 lg:pb-24"
    >
      {/* Background ambient layers */}
      <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden" aria-hidden="true">
        {/* Radial-masked technical grid */}
        <div
          className="absolute inset-0 bg-grid-pattern opacity-70"
          style={{
            maskImage: 'radial-gradient(ellipse 80% 65% at 50% 42%, #000 40%, transparent 100%)',
            WebkitMaskImage:
              'radial-gradient(ellipse 80% 65% at 50% 42%, #000 40%, transparent 100%)',
          }}
        />

        {/* Animated gradient orbs */}
        <div className="animate-aurora absolute -top-32 left-1/4 h-[520px] w-[520px] rounded-full bg-blue-600/20 blur-[120px]" />
        <div className="animate-aurora-delayed absolute top-16 -right-20 h-[480px] w-[480px] rounded-full bg-purple-600/20 blur-[130px]" />
        <div className="animate-aurora absolute bottom-0 left-10 h-[380px] w-[380px] rounded-full bg-cyan-500/15 blur-[110px]" />

        {/* Subtle horizon line */}
        <div className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-blue-500/30 to-transparent" />
      </div>

      <div className="mx-auto w-full max-w-7xl px-5 sm:px-8">
        <div className="grid items-center gap-14 lg:grid-cols-12 lg:gap-10">
          {/* Left Content Column */}
          <motion.div
            variants={containerVariants}
            initial="hidden"
            animate="visible"
            className="lg:col-span-6 text-center lg:text-left"
          >
            {/* Eyebrow badge */}
            <motion.div variants={itemVariants} className="mb-6 flex justify-center lg:justify-start">
              <span className="inline-flex items-center gap-2 rounded-full border border-cyan-400/25 bg-cyan-500/10 px-4 py-1.5 text-xs font-medium tracking-wide text-cyan-200 backdrop-blur-md">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-cyan-400 opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-cyan-300" />
                </span>
                AI-Powered Recruitment &amp; Onboarding
              </span>
            </motion.div>

            {/* Main headline */}
            <motion.h1
              variants={itemVariants}
              className="font-display text-4xl font-extrabold leading-[1.08] tracking-tight text-white sm:text-5xl lg:text-[3.65rem]"
            >
              Recruitment That Recognizes{' '}
              <span className="gradient-text">Real Talent.</span>
            </motion.h1>

            {/* Supporting description */}
            <motion.p
              variants={itemVariants}
              className="mx-auto mt-6 max-w-xl text-base leading-relaxed text-slate-300/90 sm:text-lg lg:mx-0"
            >
              Transform your hiring process with AI-powered resume screening, practical
              project assessments, and intelligent candidate evaluation.
            </motion.p>

            {/* CTA Buttons */}
            <motion.div
              variants={itemVariants}
              className="mt-9 flex flex-col items-center justify-center gap-4 sm:flex-row lg:justify-start"
            >
              <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }} className="w-full sm:w-auto">
                <Link
                  to="/login"
                  className="btn-primary-glow inline-flex w-full items-center justify-center gap-2 rounded-full px-7 py-3.5 text-sm font-semibold text-white sm:w-auto focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#050816]"
                >
                  <span>Get Started</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </motion.div>

              <motion.button
                type="button"
                onClick={scrollToFeatures}
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
                className="group inline-flex w-full items-center justify-center gap-2 rounded-full border border-white/15 bg-white/[0.04] px-7 py-3.5 text-sm font-semibold text-slate-100 backdrop-blur-md transition-colors duration-200 hover:border-cyan-400/40 hover:bg-white/[0.08] sm:w-auto focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
              >
                <span>Explore Platform</span>
                <ChevronDown className="h-4 w-4 text-cyan-300 transition-transform duration-200 group-hover:translate-y-0.5" />
              </motion.button>
            </motion.div>

            {/* Compact capability strip */}
            <motion.div
              variants={itemVariants}
              className="mt-10 flex flex-wrap items-center justify-center gap-x-6 gap-y-3 border-t border-white/[0.08] pt-7 text-xs font-medium text-slate-400 lg:justify-start"
            >
              <span className="inline-flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-cyan-400" />
                Skills-First Evaluation
              </span>
              <span className="inline-flex items-center gap-2">
                <Code2 className="h-4 w-4 text-blue-400" />
                Real-World Assessments
              </span>
              <span className="inline-flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-purple-400" />
                Structured AI Reports
              </span>
            </motion.div>
          </motion.div>

          {/* Right Animated Visual Showcase */}
          <div className="relative mx-auto w-full max-w-[560px] lg:col-span-6 lg:max-w-none">
            {/* Orbital ambient glow rings */}
            <div
              aria-hidden="true"
              className="animate-pulse-ring pointer-events-none absolute top-1/2 left-1/2 h-[340px] w-[340px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-cyan-400/15 sm:h-[440px] sm:w-[440px]"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-1/2 h-[260px] w-[260px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-gradient-to-tr from-blue-600/20 via-purple-600/20 to-cyan-500/20 blur-3xl sm:h-[340px] sm:w-[340px]"
            />

            <div className="relative px-2 py-8 sm:px-6 sm:py-10">
              {/* Primary Candidate Evaluation Card */}
              <motion.div
                initial={{ opacity: 0, y: 28, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.75, delay: 0.25, ease: [0.22, 1, 0.36, 1] }}
                className="glass-panel gradient-border relative z-10 mx-auto w-full max-w-[420px] rounded-2xl p-6"
              >
                {/* Header */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3.5">
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400/25 via-blue-500/25 to-purple-500/25 text-sm font-bold text-cyan-200 ring-1 ring-white/15">
                      AS
                    </div>
                    <div>
                      <h3 className="font-display text-base font-semibold text-white">
                        Ananya Sharma
                      </h3>
                      <p className="text-xs text-slate-400">Senior Frontend Engineer</p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                    Recommended
                  </span>
                </div>

                {/* AI Match Score Row */}
                <div className="mt-5 flex items-center justify-between rounded-xl border border-white/[0.07] bg-[#060b1d]/80 p-4">
                  <div>
                    <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                      Overall Evaluation
                    </p>
                    <div className="mt-1 flex items-baseline gap-1.5">
                      <span className="font-display text-3xl font-bold text-white">94</span>
                      <span className="font-mono text-xs text-cyan-300">/ 100</span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      Strong match across technical criteria
                    </p>
                  </div>

                  {/* Animated radial ring */}
                  <div className="relative flex h-16 w-16 items-center justify-center">
                    <svg className="h-16 w-16 -rotate-90" viewBox="0 0 64 64" aria-hidden="true">
                      <circle
                        cx="32"
                        cy="32"
                        r="26"
                        stroke="rgba(148,163,184,0.16)"
                        strokeWidth="5"
                        fill="none"
                      />
                      <motion.circle
                        cx="32"
                        cy="32"
                        r="26"
                        stroke="url(#heroScoreGrad)"
                        strokeWidth="5"
                        strokeLinecap="round"
                        fill="none"
                        strokeDasharray={163.36}
                        initial={{ strokeDashoffset: 163.36 }}
                        animate={{ strokeDashoffset: 163.36 * 0.06 }}
                        transition={{ duration: 1.25, delay: 0.6, ease: 'easeOut' }}
                      />
                      <defs>
                        <linearGradient id="heroScoreGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                          <stop offset="0%" stopColor="#22d3ee" />
                          <stop offset="55%" stopColor="#3b82f6" />
                          <stop offset="100%" stopColor="#a855f7" />
                        </linearGradient>
                      </defs>
                    </svg>
                    <span className="absolute font-mono text-xs font-semibold text-cyan-200">
                      94%
                    </span>
                  </div>
                </div>

                {/* Rubric Bars */}
                <div className="mt-5 space-y-3.5">
                  {SKILL_SCORES.map((skill, idx) => (
                    <div key={skill.label}>
                      <div className="mb-1.5 flex items-center justify-between text-xs">
                        <span className="text-slate-300">{skill.label}</span>
                        <span className="font-mono font-medium text-slate-200">{skill.value}%</span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.07]">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${skill.value}%` }}
                          transition={{
                            duration: 0.95,
                            delay: 0.7 + idx * 0.14,
                            ease: [0.22, 1, 0.36, 1],
                          }}
                          className={`h-full rounded-full bg-gradient-to-r ${skill.color}`}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                {/* Verified Skills */}
                <div className="mt-5 flex flex-wrap gap-2 pt-4 border-t border-white/[0.07]">
                  {['React', 'TypeScript', 'System Design', 'Testing'].map((tag) => (
                    <span
                      key={tag}
                      className="rounded-lg border border-white/[0.08] bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-slate-300"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </motion.div>

              {/* Floating Micro-Card 1: AI Resume Screening (Top Left) */}
              <motion.div
                initial={{ opacity: 0, x: -24, y: -12 }}
                animate={{ opacity: 1, x: 0, y: 0 }}
                transition={{ duration: 0.7, delay: 0.55, ease: [0.22, 1, 0.36, 1] }}
                className="relative z-20 -mt-2 mb-3 sm:absolute sm:top-0 sm:-left-4 sm:m-0"
              >
                <motion.div
                  animate={{ y: [0, -8, 0] }}
                  transition={{ duration: 5.5, repeat: Infinity, ease: 'easeInOut' }}
                  className="glass-card relative overflow-hidden rounded-xl px-4 py-3 sm:w-56"
                >
                  {/* Subtle scan beam */}
                  <div
                    aria-hidden="true"
                    className="animate-scan pointer-events-none absolute inset-x-0 top-0 h-8 bg-gradient-to-b from-transparent via-cyan-400/15 to-transparent"
                  />
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-cyan-500/15 text-cyan-300 ring-1 ring-cyan-400/30">
                      <FileSearch className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-white">AI Resume Screening</p>
                      <p className="truncate text-[11px] text-cyan-300">12 / 12 skills matched</p>
                    </div>
                  </div>
                </motion.div>
              </motion.div>

              {/* Floating Micro-Card 2: Practical Assessment (Bottom Right) */}
              <motion.div
                initial={{ opacity: 0, x: 24, y: 12 }}
                animate={{ opacity: 1, x: 0, y: 0 }}
                transition={{ duration: 0.7, delay: 0.7, ease: [0.22, 1, 0.36, 1] }}
                className="relative z-20 mt-3 sm:absolute sm:right-0 sm:bottom-2 sm:m-0"
              >
                <motion.div
                  animate={{ y: [0, 8, 0] }}
                  transition={{ duration: 6.2, repeat: Infinity, ease: 'easeInOut', delay: 0.8 }}
                  className="glass-card rounded-xl px-4 py-3 sm:w-60"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-purple-500/20 text-purple-300 ring-1 ring-purple-400/30">
                        <Terminal className="h-3.5 w-3.5" />
                      </div>
                      <span className="text-xs font-semibold text-white">Project Evaluation</span>
                    </div>
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  </div>
                  <div className="mt-2 flex items-center justify-between rounded-lg bg-[#050816]/80 px-2.5 py-1.5 font-mono text-[10px] text-slate-300 ring-1 ring-white/[0.06]">
                    <span>suite: passed</span>
                    <span className="text-emerald-300">24 / 24 checks</span>
                  </div>
                </motion.div>
              </motion.div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
