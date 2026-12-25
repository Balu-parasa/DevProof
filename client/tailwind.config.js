/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        navy: '#1E1147',
        violet: {
          accent: '#6D3FE8',
          soft: '#F4F0FF',
          border: '#E5DCFA'
        }
      },
      fontFamily: {
        sans: ['Manrope', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace']
      },
      boxShadow: {
        soft: '0 10px 30px -10px rgba(30, 17, 71, 0.08)',
        card: '0 4px 20px -4px rgba(109, 63, 232, 0.08)'
      }
    }
  },
  plugins: []
};
