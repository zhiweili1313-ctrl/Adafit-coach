/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#141414',
        paper: '#eef0f2',
        ember: '#f15a22',
        'ember-soft': '#fde8de',
        mist: '#e1e7f1',
        'mist-ink': '#2b3650',
        // legacy tokens, remapped to the new palette
        lime: '#f15a22',
        coral: '#f15a22',
        cobalt: '#2b3650'
      },
      fontFamily: {
        sans: ['-apple-system', 'BlinkMacSystemFont', '"SF Pro Display"', 'Inter', '"PingFang SC"', '"Noto Sans SC"', 'system-ui', 'sans-serif']
      },
      boxShadow: {
        app: '0 18px 60px rgba(20, 24, 32, .10)',
        soft: '0 1px 2px rgba(20, 24, 32, .04), 0 8px 24px rgba(20, 24, 32, .05)',
        float: '0 10px 30px rgba(20, 24, 32, .14)'
      }
    }
  },
  plugins: []
}
