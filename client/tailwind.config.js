export default {
  content: ['./index.html', './src/**/*.jsx'],
  theme: { extend: {
    colors: { navy: { DEFAULT: '#0B1F3A', 800: '#12305A' }, teal: { DEFAULT: '#0F9D8F', light: '#5EEAD4' }, mist: '#F2F6F8' },
    fontFamily: { sans: ['"Public Sans"', 'system-ui', 'sans-serif'], display: ['"Bricolage Grotesque"', 'system-ui', 'sans-serif'] },
  } },
};
