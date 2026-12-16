/* Tailwind build config (was inline in index.html for the Play CDN).
   Rebuild tailwind.css after adding classes: npm install && npm run build:css */
const colors = { base: '#1e1e1e', mantle: '#181818', crust: '#111111', surface: '#303030', overlay: '#7c7c7c', text: '#eaeaea', sub: '#c4c4c4',
  mauve: '#3daee9', blue: '#6cb6ff', pink: '#e2a7c9', green: '#57d98b', peach: '#f5a25d', red: '#f06a5a', yellow: '#e8c468', teal: '#3fc9c9' };
const names = Object.keys(colors).join('|');
module.exports = {
  content: ['./index.html', './os.js', './data.js', './apps/**/*.js'],
  // classes built at runtime from a colour name: bg-${c}, text-${col}, bg-${c}/15, border-${c}/30 (system.js, terminal.js, welcome.js)
  safelist: [
    { pattern: new RegExp(`^(bg|text|border)-(${names})$`) },
    { pattern: new RegExp(`^(bg|border)-(${names})/(15|25|30)$`), variants: ['hover'] }
  ],
  theme: { extend: {
    fontFamily: { sans: ['Inter', 'system-ui', 'sans-serif'], mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'] },
    colors
  } }
};
