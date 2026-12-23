/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: { extend: {
    colors: { navy:'#080F1F', blood:'#E63946', crimson:'#FF365D', cyanx:'#20D9E8' },
    fontFamily: { sans: ['Inter','ui-sans-system','system-ui','sans-serif'] },
    boxShadow: { glow:'0 0 40px rgba(230,57,70,.35)', glass:'0 8px 32px rgba(0,0,0,.25)' },
  }},
  plugins: [],
};
