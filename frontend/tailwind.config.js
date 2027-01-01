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
        canvas: "var(--bg-canvas)",
        "wb-canvas": "var(--bg-workbench)",
        surface: "var(--bg-surface)",
        subtle: "var(--bg-subtle)",
        rail: {
          DEFAULT: "var(--bg-rail)",
          ink: "var(--rail-ink)",
          surface: "var(--rail-surface)",
          border: "var(--rail-border)",
        },
        line: "var(--br-border)",
        "line-inner": "var(--br-border-inner)",
        ink: "var(--br-ink)",
        muted: "var(--br-muted)",
        label: "var(--br-label)",
        anchor: {
          DEFAULT: "var(--br-anchor)",
          ink: "var(--br-anchor-ink)",
        },
        accent: {
          DEFAULT: "var(--br-accent)",
          hover: "var(--br-accent-hover)",
          ink: "var(--br-accent-ink)",
        },
        berry: "var(--br-berry)",
        plum: "var(--br-plum)",
        amberwarm: "var(--br-amber)",
        blush: "var(--br-blush)",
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
        editorial: "0 18px 42px -20px var(--br-shadow)",
        card: "0 6px 22px -12px var(--br-shadow)",
      },
    },
  },
  plugins: [],
};
