/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['Manrope', 'Inter', 'system-ui', 'sans-serif'],
      },
      colors: {
        brand: {
          50: '#edf3fa',
          100: '#dce8f5',
          200: '#c5d6e9',
          300: '#9fb9d5',
          400: '#6f96bb',
          500: '#1c3d69',
          600: '#0e2747',
          700: '#0a1f3a',
          800: '#081a31',
          900: '#061426',
          950: '#040d1a',
        },
        slate: {
          50: '#f3f5f9',
          100: '#eef2f7',
          200: '#e1e7f0',
          300: '#d5dce8',
          400: '#8aa4c4',
          500: '#5b6b82',
          600: '#4b5c74',
          700: '#243754',
          800: '#14213a',
          900: '#0e2747',
          950: '#081a31',
        },
      },
      boxShadow: {
        card: '0 1px 2px 0 rgb(20 33 58 / 0.03)',
        'card-hover': '0 8px 24px -16px rgb(20 33 58 / 0.22)',
      },
    },
  },
  plugins: [],
};
