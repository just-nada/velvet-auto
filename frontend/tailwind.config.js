/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,jsx,ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        surface: "#fbf9f6",
        primary: "#745757",
        secondary: "#d4af37",
        accent: "#e8c2c2",
        "on-surface": "#4a3f3f",
        "on-surface-variant": "#8c7e7e",
        "surface-container": "#f5f1ed",
        outline: "#d3c3c2",
      },
      borderRadius: {
        DEFAULT: "10px",
        lg: "10px",
        xl: "10px",
        full: "9999px",
      },
      fontFamily: {
        headline: ["Noto Serif", "serif"],
        body: ["Manrope", "sans-serif"],
      },
    },
  },
  plugins: [],
}