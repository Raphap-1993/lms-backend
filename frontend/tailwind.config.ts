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
      backgroundImage: {
        "aya-gradient": "linear-gradient(150deg, #63d4a4 0%, #35ab83 55%, #2b7e66 100%)",
        "mist-gradient": "radial-gradient(circle at 20% 10%, #d9efe5 0%, #f2f8f4 45%, #e4f2eb 100%)"
      }
    }
  },
  plugins: []
};

export default config;
