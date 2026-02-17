import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}"
  ],
  theme: {
    extend: {
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))"
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))"
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))"
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))"
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))"
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))"
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))"
        },
        ink: {
          900: "#143538",
          700: "#28585a",
          500: "#5f807f"
        },
        surface: {
          50: "#f2f8f4",
          100: "#e5f0ea",
          200: "#d2e4db"
        },
        brand: {
          50: "#eefcf4",
          100: "#d4f4e3",
          300: "#8ed9b8",
          500: "#42b986",
          700: "#2d7d61"
        },
        earth: {
          100: "#f5ebdc",
          300: "#e7c79d",
          500: "#cc9a63"
        }
      },
      boxShadow: {
        soft: "0 18px 40px rgba(23, 53, 56, 0.08)",
        float: "0 24px 48px rgba(34, 93, 90, 0.14)"
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)"
      },
      backgroundImage: {
        "aya-gradient": "linear-gradient(150deg, #63d4a4 0%, #35ab83 55%, #2b7e66 100%)",
        "mist-gradient": "radial-gradient(circle at 20% 10%, #d9efe5 0%, #f2f8f4 45%, #e4f2eb 100%)"
      }
    }
  },
  plugins: []
};

export default config;
