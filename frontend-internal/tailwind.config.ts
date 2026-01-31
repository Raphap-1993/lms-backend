import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: {
          900: "#0f172a",
          700: "#334155",
          500: "#64748b"
        },
        surface: {
          50: "#fafafa",
          100: "#f1f5f9",
          200: "#e2e8f0"
        }
      }
    }
  },
  plugins: []
};

export default config;
