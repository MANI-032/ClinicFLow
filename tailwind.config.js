/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      colors: {
        canvas: '#090D16',
        surface: '#111827',
        'surface-hover': '#1A2333',
        brand: {
          DEFAULT: '#14B8A6',
          hover: '#0D9488',
          glow: 'rgba(20, 184, 166, 0.25)',
        },
        whatsapp: {
          DEFAULT: '#10B981',
          hover: '#059669',
        },
      },
      boxShadow: {
        'teal-glow': '0 0 0 1px rgba(20, 184, 166, 0.65), 0 0 20px rgba(20, 184, 166, 0.18)',
        'emerald-glow': '0 4px 20px rgba(16, 185, 129, 0.2)',
        panel: '0 12px 40px -12px rgba(0, 0, 0, 0.55)',
      },
    },
  },
  plugins: [],
};
