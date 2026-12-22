import React from 'react'

interface YogyataLogoProps {
  className?: string
  showText?: boolean
  size?: 'sm' | 'md' | 'lg'
}

export const YogyataLogo: React.FC<YogyataLogoProps> = ({
  className = '',
  showText = true,
  size = 'md',
}) => {
  const iconSize = size === 'sm' ? 'h-8 w-8' : size === 'lg' ? 'h-11 w-11' : 'h-9 w-9'
  const textSize = size === 'sm' ? 'text-lg' : size === 'lg' ? 'text-2xl' : 'text-xl'
  const gradId = React.useId()

  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <span
        className={`relative inline-flex ${iconSize} items-center justify-center rounded-xl bg-gradient-to-br from-[#101c3d] to-[#060b1b] p-1.5 shadow-[0_0_24px_-6px_rgba(56,189,248,0.5)] ring-1 ring-white/15 transition-shadow duration-300 group-hover:shadow-[0_0_28px_-4px_rgba(139,92,246,0.65)]`}
      >
        <svg viewBox="0 0 48 48" fill="none" className="h-full w-full" aria-hidden="true">
          <defs>
            <linearGradient id={gradId} x1="6" y1="6" x2="42" y2="42" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#22d3ee" />
              <stop offset="52%" stopColor="#3b82f6" />
              <stop offset="100%" stopColor="#a855f7" />
            </linearGradient>
          </defs>
          <path
            d="M11 13L24 27.5L37 13"
            stroke={`url(#${gradId})`}
            strokeWidth="4.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M24 27.5V39"
            stroke={`url(#${gradId})`}
            strokeWidth="4.6"
            strokeLinecap="round"
          />
          <circle cx="24" cy="11" r="3.4" fill="#22d3ee" />
        </svg>
      </span>
      {showText && (
        <span className={`font-display ${textSize} font-bold tracking-tight text-white`}>
          Yogyata
        </span>
      )}
    </span>
  )
}
