/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ['class'],
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        obsidian: '#050807',
        charcoal: '#0B100E',
        surface: '#101714',
        elevated: '#151E19',
        emeraldPrimary: '#00C878',
        emeraldBright: '#20E58B',
        textPrimary: '#F5F8F6',
        textMuted: '#9BAAA2',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['"Plus Jakarta Sans"', 'Inter', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      boxShadow: {
        emeraldGlow: '0 0 40px rgba(0, 200, 120, 0.22)',
        glass: '0 24px 64px rgba(0, 0, 0, 0.65), inset 0 1px 0 rgba(255, 255, 255, 0.06)',
      },
      keyframes: {
        pulseSlow: {
          '0%, 100%': { opacity: '0.55', transform: 'scale(1)' },
          '50%': { opacity: '0.85', transform: 'scale(1.04)' },
        },
      },
      animation: {
        'pulse-slow': 'pulseSlow 7s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
