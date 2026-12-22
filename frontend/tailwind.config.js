/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: { 50: '#f1f7f2', 100: '#dcebdf', 200: '#b9d7c0', 300: '#8bbb98', 400: '#5a9a6c', 500: '#3b7e50', 600: '#2c6540', 700: '#245135', 800: '#1f412c', 900: '#1a3625' },
        gold: { 100: '#f6efd9', 300: '#dcc27a', 500: '#b8963e', 700: '#8a6d24' },
      },
      fontFamily: { sans: ['Inter', '"Noto Sans Tamil"', 'Latha', '"Nirmala UI"', 'system-ui', 'sans-serif'] },
    },
  },
  plugins: [],
};
