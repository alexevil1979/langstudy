import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          'Inter',
          'Segoe UI',
          'Noto Sans',
          'Noto Sans Thai',
          'Noto Sans SC',
          'Microsoft YaHei',
          'system-ui',
          'sans-serif',
        ],
      },
      colors: {
        brand: {
          50: '#eef6ff',
          100: '#d9ebff',
          200: '#bcddff',
          300: '#8ec7ff',
          400: '#59a6ff',
          500: '#3381ff',
          600: '#1d62f5',
          700: '#164de1',
          800: '#183fb6',
          900: '#19398f',
        },
      },
    },
  },
  plugins: [],
};

export default config;
