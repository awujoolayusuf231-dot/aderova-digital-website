import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{js,ts,jsx,tsx,mdx}", "./components/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        brand: { red: "#E5232D", dark: "#B91420", ink: "#151515", muted: "#6B6B6B", cream: "#F7F5F1" }
      },
      fontFamily: { sans: ["Arial", "Helvetica", "sans-serif"] },
      boxShadow: { soft: "0 22px 70px rgba(18,18,18,.09)" }
    }
  },
  plugins: []
};
export default config;