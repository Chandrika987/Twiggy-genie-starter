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
        ivory: "#f6f1e7",
        cream: "#efe6d4",
        linen: "#e4d8c4",
        forest: {
          DEFAULT: "#1e3a2f",
          mid: "#2c5544",
        },
        charcoal: "#1b1916",
        ink: "#2a241c",
        brass: "#b0895e",
        terracotta: "#8f3d2a",
        muted: "#6f675c",
      },
      fontFamily: {
        sans: ["var(--font-outfit)", "system-ui", "sans-serif"],
        display: ["var(--font-fraunces)", "Georgia", "serif"],
      },
    },
  },
  plugins: [],
} satisfies Config;
