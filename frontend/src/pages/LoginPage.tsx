import React from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowLeft, Info } from 'lucide-react'
import { YogyataLogo } from '../components/YogyataLogo'

export const LoginPage: React.FC = () => {
  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#050816] px-5 py-12 text-slate-100">
      {/* Ambient background */}
      <div className="pointer-events-none absolute inset-0 -z-10" aria-hidden="true">
        <div className="animate-aurora absolute -top-24 left-1/3 h-96 w-96 rounded-full bg-blue-600/20 blur-[120px]" />
        <div className="animate-aurora-delayed absolute bottom-0 right-1/4 h-96 w-96 rounded-full bg-purple-600/20 blur-[120px]" />
        <div
          className="absolute inset-0 bg-grid-pattern opacity-40"
          style={{
            maskImage: 'radial-gradient(ellipse 65% 65% at 50% 50%, #000 30%, transparent 100%)',
            WebkitMaskImage:
              'radial-gradient(ellipse 65% 65% at 50% 50%, #000 30%, transparent 100%)',
          }}
        />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 20, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
        className="glass-panel gradient-border w-full max-w-md rounded-2xl p-8 text-center"
      >
        <div className="flex justify-center">
          <YogyataLogo size="lg" />
        </div>

        <h1 className="mt-6 font-display text-2xl font-bold text-white">
          Welcome to Yogyata
        </h1>
        <p className="mt-2 text-sm text-slate-400">
          The workspace login experience is reserved for the next module and is not yet
          connected in this frontend landing page preview.
        </p>

        <div className="mt-6 flex items-start gap-3 rounded-xl border border-cyan-400/20 bg-cyan-500/[0.07] p-4 text-left text-xs leading-relaxed text-cyan-100">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-cyan-300" />
          <span>
            Route <code className="font-mono text-cyan-200">/login</code> is wired cleanly so
            navigation buttons work seamlessly. Authentication and dashboards are intentionally
            excluded from this build.
          </span>
        </div>

        <div className="mt-7">
          <Link
            to="/"
            className="btn-primary-glow inline-flex w-full items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-semibold text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Home</span>
          </Link>
        </div>
      </motion.div>
    </div>
  )
}
