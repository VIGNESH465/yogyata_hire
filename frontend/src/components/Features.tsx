import React from 'react'
import { motion } from 'framer-motion'
import {
  CheckCircle2,
  Code2,
  FileSearch,
  Rocket,
  Sparkles,
} from 'lucide-react'

interface FeatureItem {
  title: string
  description: string
  icon: React.ElementType
  accentText: string
  accentBg: string
  accentBorder: string
  glowColor: string
  preview: React.ReactNode
}

const FEATURES: FeatureItem[] = [
  {
    title: 'AI Resume Screening',
    description:
      'Analyze candidate resumes and identify relevant skills and qualifications.',
    icon: FileSearch,
    accentText: 'text-cyan-300',
    accentBg: 'bg-cyan-500/15',
    accentBorder: 'ring-cyan-400/30',
    glowColor: 'rgba(34, 211, 238, 0.14)',
    preview: (
      <div className="mt-6 space-y-2.5 rounded-xl border border-white/[0.06] bg-[#050918]/75 p-3.5">
        {[
          { skill: 'TypeScript & React', match: 97 },
          { skill: 'Backend Architecture', match: 89 },
        ].map((item) => (
          <div key={item.skill}>
            <div className="mb-1 flex justify-between text-[11px]">
              <span className="text-slate-300">{item.skill}</span>
              <span className="font-mono text-cyan-300">{item.match}% match</span>
            </div>
            <div className="h-1.5 rounded-full bg-white/[0.07]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-blue-500"
                style={{ width: `${item.match}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    ),
  },
  {
    title: 'Practical Project Assessment',
    description:
      'Evaluate candidates through real-world engineering assignments.',
    icon: Code2,
    accentText: 'text-blue-300',
    accentBg: 'bg-blue-500/15',
    accentBorder: 'ring-blue-400/30',
    glowColor: 'rgba(59, 130, 246, 0.15)',
    preview: (
      <div className="mt-6 rounded-xl border border-white/[0.06] bg-[#050918]/75 p-3.5 font-mono text-[11px]">
        <div className="flex items-center justify-between text-slate-400">
          <span>task/realtime-api</span>
          <span className="rounded bg-blue-500/15 px-1.5 py-0.5 text-[10px] text-blue-300">
            Submitted
          </span>
        </div>
        <div className="mt-2.5 flex items-center gap-2 text-emerald-300">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
          <span>Integration suite passed · 24/24</span>
        </div>
      </div>
    ),
  },
  {
    title: 'AI Project Evaluation',
    description:
      'Analyze submitted projects and generate structured evaluation reports.',
    icon: Sparkles,
    accentText: 'text-purple-300',
    accentBg: 'bg-purple-500/15',
    accentBorder: 'ring-purple-400/30',
    glowColor: 'rgba(168, 85, 247, 0.15)',
    preview: (
      <div className="mt-6 grid grid-cols-3 gap-2 rounded-xl border border-white/[0.06] bg-[#050918]/75 p-3">
        {[
          { label: 'Quality', score: '9.4' },
          { label: 'Design', score: '9.1' },
          { label: 'Logic', score: '9.5' },
        ].map((metric) => (
          <div
            key={metric.label}
            className="rounded-lg bg-white/[0.03] px-2 py-2 text-center ring-1 ring-white/[0.05]"
          >
            <div className="font-mono text-sm font-semibold text-purple-200">{metric.score}</div>
            <div className="mt-0.5 text-[10px] text-slate-400">{metric.label}</div>
          </div>
        ))}
      </div>
    ),
  },
  {
    title: 'Smart Onboarding',
    description: 'Simplify offer management and employee onboarding.',
    icon: Rocket,
    accentText: 'text-sky-300',
    accentBg: 'bg-sky-500/15',
    accentBorder: 'ring-sky-400/30',
    glowColor: 'rgba(56, 189, 248, 0.14)',
    preview: (
      <div className="mt-6 flex flex-wrap items-center gap-2 rounded-xl border border-white/[0.06] bg-[#050918]/75 p-3.5">
        {[
          { label: 'Offer Signed', done: true },
          { label: 'Documents', done: true },
          { label: 'Day 1 Setup', done: false },
        ].map((step) => (
          <span
            key={step.label}
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium ring-1 ${
              step.done
                ? 'bg-emerald-500/10 text-emerald-300 ring-emerald-400/25'
                : 'bg-white/[0.04] text-slate-300 ring-white/10'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                step.done ? 'bg-emerald-400' : 'bg-sky-400'
              }`}
            />
            {step.label}
          </span>
        ))}
      </div>
    ),
  },
]

const FeatureCard: React.FC<{ feature: FeatureItem; index: number }> = ({ feature, index }) => {
  const Icon = feature.icon
  const [mousePos, setMousePos] = React.useState<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  })

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    setMousePos({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      active: true,
    })
  }

  return (
    <motion.article
      initial={{ opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.6, delay: index * 0.08, ease: [0.22, 1, 0.36, 1] }}
      whileHover={{ y: -6 }}
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setMousePos((prev) => ({ ...prev, active: false }))}
      className="glass-card group relative flex flex-col justify-between overflow-hidden rounded-2xl p-6 sm:p-7 transition-colors duration-300 hover:border-white/20"
    >
      {/* Interactive cursor glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-300"
        style={{
          opacity: mousePos.active ? 1 : 0,
          background: `radial-gradient(320px circle at ${mousePos.x}px ${mousePos.y}px, ${feature.glowColor}, transparent 70%)`,
        }}
      />

      <div className="relative z-10">
        <div
          className={`inline-flex h-12 w-12 items-center justify-center rounded-xl ${feature.accentBg} ${feature.accentText} ring-1 ${feature.accentBorder} transition-transform duration-300 group-hover:scale-105`}
        >
          <Icon className="h-6 w-6" />
        </div>

        <h3 className="mt-5 font-display text-xl font-bold text-white tracking-tight">
          {feature.title}
        </h3>
        <p className="mt-2.5 text-sm leading-relaxed text-slate-300/90 sm:text-[15px]">
          {feature.description}
        </p>
      </div>

      <div className="relative z-10">{feature.preview}</div>
    </motion.article>
  )
}

export const Features: React.FC = () => {
  return (
    <section id="features" className="relative py-24 sm:py-28">
      {/* Subtle section glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/2 -z-10 h-[520px] w-[900px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-blue-600/8 blur-[130px]"
      />

      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          className="mx-auto max-w-2xl text-center"
        >
          <span className="inline-flex items-center gap-2 rounded-full border border-blue-400/25 bg-blue-500/10 px-3.5 py-1 text-xs font-medium text-blue-200">
            Platform Highlights
          </span>
          <h2 className="mt-5 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-[2.75rem] lg:leading-[1.14]">
            Intelligent Hiring, Built for{' '}
            <span className="gradient-text">Modern Teams</span>
          </h2>
          <p className="mt-4 text-base text-slate-400 sm:text-lg">
            Four tightly connected capabilities that bring clarity, speed, and consistency to
            every stage of talent evaluation.
          </p>
        </motion.div>

        <div className="mt-14 grid grid-cols-1 gap-6 md:grid-cols-2">
          {FEATURES.map((feature, index) => (
            <FeatureCard key={feature.title} feature={feature} index={index} />
          ))}
        </div>
      </div>
    </section>
  )
}
