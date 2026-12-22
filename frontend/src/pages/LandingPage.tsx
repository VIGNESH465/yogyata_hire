import React from 'react'
import { Navbar } from '../components/Navbar'
import { Hero } from '../components/Hero'
import { Features } from '../components/Features'
import { HowItWorks } from '../components/HowItWorks'
import { WhyYogyata } from '../components/WhyYogyata'
import { CTA } from '../components/CTA'
import { Footer } from '../components/Footer'

export const LandingPage: React.FC = () => {
  return (
    <div className="min-h-screen bg-[#050816] text-slate-100">
      <Navbar />
      <main>
        <Hero />
        <Features />
        <HowItWorks />
        <WhyYogyata />
        <CTA />
      </main>
      <Footer />
    </div>
  )
}
