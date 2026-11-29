/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        bg: { DEFAULT: "#0b0d12", panel: "#12151d", elevated: "#181c26", line: "#232837" },
        accent: { violet: "#7c5cff", cyan: "#22d3ee", gold: "#e8b84b" },
        up: "#26a69a",
        down: "#ef5350",
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
        mono: ["JetBrains Mono", "ui-monospace", "monospace"],
      },
    },
  },
  plugins: [],
};