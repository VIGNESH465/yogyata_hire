import React from 'react'
import { Link } from 'react-router-dom'
import { YogyataLogo } from './YogyataLogo'

const NAV_ITEMS = [
  { label: 'Home', id: 'home' },
  { label: 'Features', id: 'features' },
  { label: 'How It Works', id: 'how-it-works' },
  { label: 'About', id: 'about' },
]

const FEATURE_ITEMS = [
  { label: 'AI Resume Screening', id: 'features' },
  { label: 'Practical Project Assessment', id: 'features' },
  { label: 'AI Project Evaluation', id: 'features' },
  { label: 'Smart Onboarding', id: 'features' },
]

export const Footer: React.FC = () => {
  const scrollToSection = (e: React.MouseEvent<HTMLAnchorElement>, id: string) => {
    e.preventDefault()
    const el = document.getElementById(id)
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  return (
    <footer className="relative border-t border-white/[0.08] bg-[#040713]">
      {/* Subtle gradient hairline */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-400/35 to-transparent"
      />

      <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8">
        <div className="grid grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-12">
          {/* Brand Description */}
          <div className="sm:col-span-2 lg:col-span-5">
            <a
              href="#home"
              onClick={(e) => scrollToSection(e, 'home')}
              className="group inline-flex items-center focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded-xl"
            >
              <YogyataLogo size="md" />
            </a>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-slate-400">
              An AI-powered recruitment and employee onboarding platform designed to recognize
              real talent through intelligent resume screening, practical assessments, and
              structured evaluation.
            </p>
          </div>

          {/* Navigation Links */}
          <div className="lg:col-span-2">
            <h3 className="font-display text-sm font-semibold tracking-wide text-white">
              Navigation
            </h3>
            <ul className="mt-4 space-y-2.5">
              {NAV_ITEMS.map((item) => (
                <li key={item.id}>
                  <a
                    href={`#${item.id}`}
                    onClick={(e) => scrollToSection(e, item.id)}
                    className="text-sm text-slate-400 transition-colors hover:text-cyan-300"
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Features */}
          <div className="lg:col-span-3">
            <h3 className="font-display text-sm font-semibold tracking-wide text-white">
              Features
            </h3>
            <ul className="mt-4 space-y-2.5">
              {FEATURE_ITEMS.map((item) => (
                <li key={item.label}>
                  <a
                    href={`#${item.id}`}
                    onClick={(e) => scrollToSection(e, item.id)}
                    className="text-sm text-slate-400 transition-colors hover:text-cyan-300"
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Account */}
          <div className="lg:col-span-2">
            <h3 className="font-display text-sm font-semibold tracking-wide text-white">
              Platform Access
            </h3>
            <ul className="mt-4 space-y-2.5">
              <li>
                <a
                  href="#how-it-works"
                  onClick={(e) => scrollToSection(e, 'how-it-works')}
                  className="text-sm text-slate-400 transition-colors hover:text-cyan-300"
                >
                  How It Works
                </a>
              </li>
              <li>
                <Link
                  to="/login"
                  className="text-sm text-slate-400 transition-colors hover:text-cyan-300"
                >
                  Login
                </Link>
              </li>
              <li>
                <Link
                  to="/login"
                  className="text-sm font-medium text-cyan-300 transition-colors hover:text-cyan-200"
                >
                  Get Started
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Copyright */}
        <div className="mt-14 flex flex-col items-center justify-between gap-4 border-t border-white/[0.06] pt-8 text-xs text-slate-500 sm:flex-row">
          <p>&copy; {new Date().getFullYear()} Yogyata. All rights reserved.</p>
          <p>AI-Powered Recruitment &amp; Employee Onboarding Platform</p>
        </div>
      </div>
    </footer>
  )
}
