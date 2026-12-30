/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#060606',
        coal: '#0A0A0A',
        graphite: '#101010',
        smoke: '#171717',
        ash: '#242424',
        gold: {
          50: '#FFFBEB',
          100: '#FFF4C7',
          200: '#FFE88A',
          300: '#FFDB4D',
          400: '#FFD12E',
          500: '#FFC928',
          600: '#E5A800',
          700: '#B87F00',
          800: '#8A5D00',
          900: '#5C3D00',
          DEFAULT: '#FFC928',
        },
      },
      fontFamily: {
        display: ['Unbounded', 'Manrope', 'system-ui', 'sans-serif'],
        sans: ['Manrope', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        mono: ['JetBrains Mono', 'Consolas', 'monospace'],
      },
      boxShadow: {
        gold: '0 0 0 1px rgba(255,201,40,.22), 0 18px 60px -22px rgba(255,201,40,.45)',
        'gold-sm': '0 0 0 1px rgba(255,201,40,.2), 0 10px 35px -18px rgba(255,201,40,.5)',
        card: '0 24px 80px -32px rgba(0,0,0,.9)',
      },
      backgroundImage: {
        'gold-gradient': 'linear-gradient(115deg, #FFF0A6 0%, #FFC928 38%, #E5A800 72%, #FFE88A 100%)',
        'gold-text': 'linear-gradient(180deg, #FFF8D6 0%, #FFC928 48%, #C88F00 100%)',
        grid: 'linear-gradient(rgba(255,255,255,.035) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.035) 1px, transparent 1px)',
        'radial-gold': 'radial-gradient(circle at center, rgba(255,201,40,.15), transparent 65%)',
      },
      backgroundSize: {
        grid: '64px 64px',
      },
      keyframes: {
        float: {
          '0%, 100%': { transform: 'translateY(0) rotate(0deg)' },
          '50%': { transform: 'translateY(-18px) rotate(4deg)' },
        },
        'float-slow': {
          '0%, 100%': { transform: 'translateY(0) rotate(-6deg)' },
          '50%': { transform: 'translateY(-26px) rotate(2deg)' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% center' },
          '100%': { backgroundPosition: '200% center' },
        },
        'pulse-gold': {
          '0%, 100%': { boxShadow: '0 0 0 0 rgba(255,201,40,.35)' },
          '50%': { boxShadow: '0 0 0 12px rgba(255,201,40,0)' },
        },
        marquee: {
          '0%': { transform: 'translateX(0)' },
          '100%': { transform: 'translateX(-50%)' },
        },
        'fade-up': {
          '0%': { opacity: '0', transform: 'translateY(18px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        scan: {
          '0%': { transform: 'translateY(-100%)' },
          '100%': { transform: 'translateY(100%)' },
        },
        'spin-slow': {
          to: { transform: 'rotate(360deg)' },
        },
      },
      animation: {
        float: 'float 7s ease-in-out infinite',
        'float-slow': 'float-slow 11s ease-in-out infinite',
        shimmer: 'shimmer 3.4s linear infinite',
        'pulse-gold': 'pulse-gold 2.4s ease-in-out infinite',
        marquee: 'marquee 38s linear infinite',
        'fade-up': 'fade-up .6s cubic-bezier(.22,1,.36,1) both',
        scan: 'scan 5s linear infinite',
        'spin-slow': 'spin-slow 18s linear infinite',
      },
    },
  },
  plugins: [],
};
