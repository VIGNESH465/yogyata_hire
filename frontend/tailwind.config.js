/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx,js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#EFF6FF',
          100: '#DBEAFE',
          200: '#BFDBFE',
          300: '#93C5FD',
          400: '#60A5FA',
          500: '#3B82F6',
          600: '#2563EB',
          700: '#1D4ED8',
          800: '#1E40AF',
          900: '#0F2A56',
          950: '#0A1C3D',
        },
        surface: {
          DEFAULT: '#FFFFFF',
          muted: '#F4F8FF',
          subtle: '#F8FBFF',
          dark: '#0A1C3D',
          darkCard: '#122954',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 1px 2px rgba(15, 42, 86, 0.04), 0 8px 24px -8px rgba(15, 42, 86, 0.07)',
        card: '0 2px 6px rgba(15, 42, 86, 0.04), 0 12px 32px -12px rgba(37, 99, 235, 0.14)',
        lift: '0 12px 32px -8px rgba(15, 42, 86, 0.14), 0 4px 12px rgba(37, 99, 235, 0.16)',
        glow: '0 18px 48px -12px rgba(37, 99, 235, 0.30)',
      },
      borderRadius: {
        xl2: '1.25rem',
      },
    },
  },
  plugins: [],
};
