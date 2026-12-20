import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    container: {
      center: true,
      padding: "1.5rem",
      screens: {
        "2xl": "1400px",
      },
    },
    extend: {
      colors: {
        border: {
          DEFAULT: "hsl(var(--border))",
          soft: "hsl(var(--border-soft))",
        },
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        rail: {
          DEFAULT: "hsl(var(--rail))",
          foreground: "hsl(var(--rail-foreground))",
          muted: "hsl(var(--rail-muted))",
          border: "hsl(var(--rail-border))",
          hover: "hsl(var(--rail-hover))",
          active: "hsl(var(--rail-active))",
          "active-fg": "hsl(var(--rail-active-fg))",
          "active-icon": "hsl(var(--rail-active-icon))",
          gold: "hsl(var(--rail-gold))",
          success: "hsl(var(--rail-success))",
        },
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          text: "hsl(var(--primary-text))",
          hover: "hsl(var(--primary-hover))",
          active: "hsl(var(--primary-active))",
          soft: "hsl(var(--primary-soft))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          text: "hsl(var(--destructive-text))",
          soft: "hsl(var(--destructive-soft))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
          "border-hover": "hsl(var(--card-border-hover))",
        },
        surface: {
          DEFAULT: "hsl(var(--surface))",
          recessed: "hsl(var(--surface-recessed))",
          gold: "hsl(var(--surface-gold))",
          hover: "hsl(var(--surface-hover))",
          elevated: "hsl(var(--surface-elevated))",
        },
        success: {
          DEFAULT: "hsl(var(--success))",
          text: "hsl(var(--success-text))",
          soft: "hsl(var(--success-soft))",
          foreground: "hsl(var(--success-foreground))",
        },
        warning: {
          DEFAULT: "hsl(var(--warning))",
          soft: "hsl(var(--warning-soft))",
          foreground: "hsl(var(--warning-foreground))",
        },
        info: {
          DEFAULT: "hsl(var(--info))",
          foreground: "hsl(var(--info-foreground))",
        },
        ueh: {
          blue: "hsl(var(--ueh-blue))",
          "blue-hover": "hsl(var(--ueh-blue-hover))",
          "blue-soft": "hsl(var(--ueh-blue-soft))",
          "blue-border": "hsl(var(--ueh-blue-border))",
          gold: "hsl(var(--ueh-gold))",
          "gold-text": "hsl(var(--ueh-gold-text))",
          "gold-soft": "hsl(var(--ueh-gold-soft))",
          "gold-border": "hsl(var(--ueh-gold-border))",
          orange: "hsl(var(--ueh-orange))",
          "orange-text": "hsl(var(--ueh-orange-text))",
          "orange-soft": "hsl(var(--ueh-orange-soft))",
        },
      },
      borderRadius: {
        sm: "6px",
        md: "8px",
        lg: "12px",
        xl: "16px",
        full: "9999px",
      },
      fontFamily: {
        sans: [
          '"Inter"',
          "ui-sans-serif",
          "-apple-system",
          "BlinkMacSystemFont",
          '"Segoe UI"',
          "Helvetica",
          "Arial",
          "sans-serif",
        ],
        heading: [
          '"Inter"',
          "ui-sans-serif",
          "-apple-system",
          "BlinkMacSystemFont",
          '"Segoe UI"',
          "Helvetica",
          "Arial",
          "sans-serif",
        ],
        mono: ['"Cascadia Mono"', '"SF Mono"', "Consolas", "ui-monospace", "monospace"],
      },
      keyframes: {
        "fade-in": { from: { opacity: "0", transform: "translateY(4px)" }, to: { opacity: "1", transform: "translateY(0)" } },
        "scale-in": { from: { opacity: "0", transform: "scale(0.97)" }, to: { opacity: "1", transform: "scale(1)" } },
        "slide-in-left": { from: { opacity: "0", transform: "translateX(-12px)" }, to: { opacity: "1", transform: "translateX(0)" } },
      },
      animation: {
        "fade-in": "fade-in 0.18s cubic-bezier(0.16, 1, 0.3, 1) forwards",
        "scale-in": "scale-in 0.15s cubic-bezier(0.16, 1, 0.3, 1) forwards",
        "slide-in-left": "slide-in-left 0.18s cubic-bezier(0.16, 1, 0.3, 1) forwards",
      },
      boxShadow: {
        sm: "0 1px 2px rgba(0, 0, 0, 0.04)",
        md: "0 4px 12px rgba(0, 0, 0, 0.08)",
        lg: "0 12px 28px rgba(0, 0, 0, 0.14)",
        card: "0 1px 2px rgba(0, 0, 0, 0.04)",
        "card-hover": "0 4px 12px rgba(0, 0, 0, 0.07)",
        "card-dark": "0 1px 2px rgba(0, 0, 0, 0.30), inset 0 1px 0 rgba(255, 255, 255, 0.04)",
        "card-dark-hover": "0 4px 12px rgba(0, 0, 0, 0.42)",
        modal: "0 16px 36px rgba(0, 0, 0, 0.18)",
      },
      transitionDuration: {
        fast: "120ms",
        normal: "160ms",
        smooth: "220ms",
      },
      transitionTimingFunction: {
        "ease-out-expo": "cubic-bezier(0.16, 1, 0.3, 1)",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
};

export default config;
