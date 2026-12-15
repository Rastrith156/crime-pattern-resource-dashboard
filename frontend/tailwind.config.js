/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        ink: { 950: "#0a1020", 900: "#0e1627", 800: "#131d33", 700: "#1b2845", 600: "#2a3a5f" },
        brand: { DEFAULT: "#3b82f6", cyan: "#22d3ee", orange: "#f59e0b" },
      },
      fontFamily: { sans: ["IBM Plex Sans", "system-ui", "sans-serif"] },
    },
  },
  plugins: [],
};
