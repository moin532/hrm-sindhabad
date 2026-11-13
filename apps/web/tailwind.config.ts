import type { Config } from "tailwindcss";

export default {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "var(--background)",
        foreground: "var(--foreground)",
        charcoal: {
          DEFAULT: "var(--charcoal)",
          deep: "var(--charcoal-deep)",
          50: "var(--charcoal-50)",
          100: "var(--charcoal-100)",
          700: "var(--charcoal-700)",
          900: "var(--charcoal-900)",
        },
        gold: {
          DEFAULT: "var(--gold)",
          soft: "var(--gold-soft)",
          muted: "var(--gold-muted)",
          bronze: "var(--gold-bronze)",
          50: "var(--gold-50)",
          100: "var(--gold-100)",
          200: "var(--gold-200)",
          400: "var(--gold-400)",
          600: "var(--gold-600)",
        },
        cream: {
          DEFAULT: "var(--cream-100)",
          50: "var(--cream-50)",
          100: "var(--cream-100)",
          200: "var(--cream-200)",
        },
        taupe: {
          DEFAULT: "var(--taupe-600)",
          500: "var(--taupe-500)",
          600: "var(--taupe-600)",
        },
        sage: {
          DEFAULT: "var(--semantic-success)",
          bg: "var(--semantic-success-bg)",
          fg: "var(--semantic-success-fg)",
        },
        brick: {
          DEFAULT: "var(--semantic-danger)",
          bg: "var(--semantic-danger-bg)",
          fg: "var(--semantic-danger-fg)",
        },
        ochre: {
          DEFAULT: "var(--semantic-warning)",
          bg: "var(--semantic-warning-bg)",
          fg: "var(--semantic-warning-fg)",
        },
      },
      fontFamily: {
        sans: ["var(--font-quicksand)", "var(--font-arabic)", "sans-serif"],
      },
      ringColor: {
        gold: "var(--gold)",
      },
    },
  },
  plugins: [],
} satisfies Config;
