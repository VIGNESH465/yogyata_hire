import React from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowRight, Sparkles } from 'lucide-react'

export const CTA: React.FC = () => {
  return (
    <section className="relative py-20 sm:py-24">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <motion.div
          initial={{ opacity: 0, y: 28 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
          className="glass-panel gradient-border relative overflow-hidden rounded-3xl px-6 py-16 text-center sm:px-12 sm:py-20"
        >
          {/* Ambient radial gradient aura */}
          <div
            aria-hidden="true"
            className="animate-aurora pointer-events-none absolute -top-24 left-1/4 -z-10 h-72 w-72 rounded-full bg-blue-600/30 blur-[100px]"
          />
          <div
            aria-hidden="true"
            className="animate-aurora-delayed pointer-events-none absolute -bottom-24 right-1/4 -z-10 h-72 w-72 rounded-full bg-purple-600/30 blur-[100px]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -z-10 bg-grid-pattern opacity-35"
            style={{
              maskImage: 'radial-gradient(ellipse 65% 75% at 50% 50%, #000 30%, transparent 100%)',
              WebkitMaskImage:
                'radial-gradient(ellipse 65% 75% at 50% 50%, #000 30%, transparent 100%)',
            }}
          />

          <span className="inline-flex items-center gap-2 rounded-full border border-cyan-400/25 bg-cyan-500/10 px-4 py-1.5 text-xs font-medium text-cyan-200">
            <Sparkles className="h-3.5 w-3.5" />
            Ready to elevate hiring?
          </span>

          <h2 className="mx-auto mt-6 max-w-3xl font-display text-3xl font-extrabold tracking-tight text-white sm:text-4xl lg:text-5xl lg:leading-[1.12]">
            Build Better Teams.{' '}
            <span className="gradient-text">Discover Better Talent.</span>
          </h2>

          <p className="mx-auto mt-5 max-w-xl text-base text-slate-300/90 sm:text-lg">
            Start transforming your recruitment process with Yogyata.
          </p>

          <div className="mt-9 flex justify-center">
            <motion.div whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.96 }}>
              <Link
                to="/login"
                className="btn-primary-glow inline-flex items-center gap-2.5 rounded-full px-8 py-4 text-sm sm:text-base font-semibold text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#050816]"
              >
                <span>Get Started</span>
                <ArrowRight className="h-4 w-4 sm:h-5 sm:w-5" />
              </Link>
            </motion.div>
          </div>
        </motion.div>
      </div>
    </section>
  )
}
