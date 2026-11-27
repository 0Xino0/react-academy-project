const colorNames = [
  "canvas",
  "surface",
  "surface-subtle",
  "ink",
  "ink-secondary",
  "ink-muted",
  "divider",
  "control-border",
  "primary",
  "primary-hover",
  "primary-active",
  "on-primary",
  "surface-hover",
  "selected",
  "on-selected",
  "focus",
  "focus-gap",
  "disabled-surface",
  "info-bg",
  "info-fg",
  "info-border",
  "success-bg",
  "success-fg",
  "success-border",
  "warning-bg",
  "warning-fg",
  "warning-border",
  "danger-bg",
  "danger-fg",
  "danger-border",
  "danger",
  "danger-hover",
  "danger-active",
  "on-danger",
];

const colors = Object.fromEntries(
  colorNames.map((name) => [name, `rgb(var(--color-${name}) / <alpha-value>)`]),
);

const typeScale = (role, fontWeight) => [
  `var(--text-${role})`,
  { lineHeight: `var(--leading-${role})`, fontWeight },
];

/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        ...colors,
        scrim: "rgb(var(--color-scrim) / var(--opacity-scrim))",
      },
      fontFamily: {
        academy: ["var(--font-academy)"],
      },
      fontSize: {
        "page-title": typeScale("page-title", "700"),
        "page-title-wide": typeScale("page-title-wide", "700"),
        "auth-title": typeScale("auth-title", "700"),
        "auth-title-wide": typeScale("auth-title-wide", "700"),
        "section-title": typeScale("section-title", "600"),
        body: typeScale("body", "400"),
        label: typeScale("label", "500"),
        meta: typeScale("meta", "500"),
      },
      minHeight: {
        control: "var(--size-control)",
      },
      minWidth: {
        control: "var(--size-control)",
      },
      width: {
        sidebar: "var(--width-sidebar)",
      },
      maxWidth: {
        content: "var(--width-content)",
        dialog: "var(--width-dialog)",
        "dialog-wide": "var(--width-dialog-wide)",
      },
      borderRadius: {
        control: "var(--radius-control)",
        panel: "var(--radius-panel)",
        dialog: "var(--radius-dialog)",
        badge: "var(--radius-badge)",
      },
      boxShadow: {
        raised: "var(--shadow-raised)",
        overlay: "var(--shadow-overlay)",
      },
      transitionDuration: {
        press: "var(--duration-press)",
        surface: "var(--duration-surface)",
        overlay: "var(--duration-overlay)",
      },
      transitionTimingFunction: {
        academy: "var(--ease-academy)",
      },
    },
  },
  plugins: [],
}
