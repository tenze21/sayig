/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        emerald: '#0F3D2F',
        gold: '#C7A11B',
        parchment: '#F8F6F0',
        brass: '#D4AF37',
        crimson: '#8B2C2D',
        ink: '#1A2E25',
        sage: '#5A6B5D',
        borderGold: '#DCCFAA',
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        dzongkha: ['Noto Sans Dzongkha', 'Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        seal: '0 0 0 1px #DCCFAA',
      },
      keyframes: {
        'dragon-eye-pulse': {
          '0%': { opacity: '1', transform: 'scale(0.7)' },
          '100%': { opacity: '0', transform: 'scale(1.9)' },
        },
        'dragon-wing-expand': {
          '0%': { transform: 'scaleX(0.96)' },
          '55%': { transform: 'scaleX(1.06)' },
          '100%': { transform: 'scaleX(1)' },
        },
        'dragon-scale-weave': {
          from: { transform: 'translateX(-18px)' },
          to: { transform: 'translateX(0)' },
        },
        'gold-stamp-place': {
          '0%': { opacity: '0', transform: 'scale(1.22)' },
          '70%': { opacity: '1', transform: 'scale(0.96)' },
          '100%': { transform: 'scale(1)' },
        },
      },
      animation: {
        'dragon-eye-pulse': 'dragon-eye-pulse 100ms ease-out 1',
        'dragon-wing-expand': 'dragon-wing-expand 300ms ease-out 1',
        'dragon-scale-weave': 'dragon-scale-weave 900ms linear infinite',
        'gold-stamp-place': 'gold-stamp-place 260ms ease-out 1',
      },
    },
  },
  plugins: [],
}
