/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
    "./src/pages/**/*.{js,ts,jsx,tsx}",
    "./src/components/**/*.{js,ts,jsx,tsx}"
  ],
  theme: {
    extend: {
      colors: {
        studio: {
          sand: '#FAF8F5',
          charcoal: '#1C1917',
          peacock: '#008080'
        }
      }
    }
  },
  plugins: []
};
