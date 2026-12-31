/** @type {import('tailwindcss').Config} */
const config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx}",
    "./components/**/*.{js,ts,jsx,tsx}",
    "./features/**/*.{js,ts,jsx,tsx}"
  ],
  theme: {
    extend: {
      colors: {
        ink: "#18232e",
        muted: "#72808c",
        canvas: "#f5f8fa",
        accent: "#226f68",
        "accent-light": "#e6f4f0"
      },
      boxShadow: {
        card: "0 12px 32px rgba(28, 51, 65, .07)"
      }
    }
  },
  plugins: []
};

module.exports = config;
