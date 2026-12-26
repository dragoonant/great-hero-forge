/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        serif: ['"Noto Serif JP"', '"Yu Mincho"', 'Georgia', 'serif'],
        sans: ['"Noto Sans JP"', 'system-ui', '-apple-system', 'sans-serif'],
      },
      colors: {
        arcade: {
          bg: '#0c0b10',
          panel: '#15131c',
          gold: '#d9a441',
          crimson: '#b91c1c',
          jade: '#0f766e',
        },
      },
    },
  },
  plugins: [],
};
