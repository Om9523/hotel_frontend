import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        canvas: 'var(--bg-canvas)',
        surface: 'var(--bg-surface)',
        mutedSurface: 'var(--bg-muted)',
        sidebarBg: 'var(--bg-sidebar)',
        borderWarm: 'var(--border-warm)',
        ink: 'var(--text-primary)',
        inkMuted: 'var(--text-muted)',
        navy: {
          DEFAULT: 'var(--brand-primary)',
          hover: 'var(--brand-primary-hover)',
          soft: 'var(--brand-soft)',
          secondary: 'var(--brand-secondary)',
        },
        brass: {
          DEFAULT: 'var(--brand-accent)',
          light: 'var(--brand-accent-light)',
          soft: 'var(--brand-accent-soft)',
        },
      },
      fontFamily: {
        sans: ['var(--font-inter)', 'system-ui', 'sans-serif'],
        heading: ['var(--font-jakarta)', 'var(--font-inter)', 'system-ui', 'sans-serif'],
        serif: ['var(--font-jakarta)', 'var(--font-playfair)', 'Georgia', 'serif'],
      },
      boxShadow: {
        card: '0 1px 3px rgba(15, 23, 42, 0.05), 0 1px 2px rgba(15, 23, 42, 0.03)',
        soft: '0 8px 24px rgba(36, 75, 143, 0.08)',
      },
    },
  },
  plugins: [],
};

export default config;
