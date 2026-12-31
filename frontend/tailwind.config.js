/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        serif: ['"Fraunces"', "Georgia", "serif"],
        sans: ['"Plus Jakarta Sans"', "system-ui", "sans-serif"],
        mono: ['"JetBrains Mono"', "ui-monospace", "monospace"],
      },
      colors: {
        canvas: "var(--br-canvas)",
        surface: "var(--br-surface)",
        subtle: "var(--br-subtle)",
        line: "var(--br-border)",
        ink: "var(--br-ink)",
        muted: "var(--br-muted)",
        accent: {
          DEFAULT: "var(--br-accent)",
          ink: "var(--br-accent-ink)",
          hover: "var(--br-accent-hover)",
        },
        highlight: "var(--br-highlight)",
        confirmed: {
          bg: "var(--br-confirmed-bg)",
          text: "var(--br-confirmed-text)",
          border: "var(--br-confirmed-border)",
        },
        unclear: {
          bg: "var(--br-unclear-bg)",
          text: "var(--br-unclear-text)",
          border: "var(--br-unclear-border)",
        },
        missing: {
          bg: "var(--br-missing-bg)",
          text: "var(--br-missing-text)",
          border: "var(--br-missing-border)",
        },
        proof: {
          bg: "var(--br-proof-bg)",
          text: "var(--br-proof-text)",
          border: "var(--br-proof-border)",
        },
      },
      boxShadow: {
        editorial: "0 18px 46px -22px var(--br-shadow)",
        card: "0 6px 24px -12px var(--br-shadow)",
      },
    },
  },
  plugins: [],
};
