import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        canvas: "#F6F5F1",
        surface: "#FFFFFF",
        subtle: "#EAE7DF",
        "brand-dark": "#142629",
        brand: "#5B959E",
        "action-primary": "#2C5E66",
        "action-primary-hover": "#214A51",
        "action-accent": "#935A1A",
        "action-accent-hover": "#7A4812",
        "text-primary": "#111D20",
        "text-secondary": "#3B4A4D",
        "text-muted": "#536366",
        border: "#D4CFC4",
        "border-input": "#827F75",
        "status-success": "#1D6847",
        "status-warning": "#935A1A",
        "status-danger": "#A82E2A",
        "status-info": "#2C5E66",
      },
      fontFamily: {
        sans: ["var(--font-plus-jakarta)", "Plus Jakarta Sans", "sans-serif"],
        display: ["var(--font-montserrat)", "Montserrat", "sans-serif"],
        script: ["var(--font-dancing-script)", "Dancing Script", "cursive"],
        mono: ["var(--font-jetbrains-mono)", "JetBrains Mono", "monospace"],
      },
      borderRadius: {
        sm: "6px",
        md: "8px",
        lg: "12px",
        xl: "14px",
      },
      boxShadow: {
        card: "0 1px 3px rgba(17, 29, 32, 0.05)",
        elevated: "0 10px 28px -6px rgba(17, 29, 32, 0.14), 0 2px 8px -2px rgba(17, 29, 32, 0.06)",
      },
    },
  },
  plugins: [],
};

export default config;
