/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        sampul: '#0F5C4A',
        'sampul-gelap': '#0A3F33',
        halaman: '#F6FAF7',
        daun: '#D3EBDF',
        emas: '#B8862B',
        tinta: '#1C2A30',
        koreksi: '#C2364F',
        bantuan: '#2F6FB0',
      },
      fontFamily: {
        sans: ['Lexend', 'system-ui', 'sans-serif'],
        quran: ['"Amiri Quran"', 'serif'],
      },
      fontSize: {
        sm: ['0.875rem', { lineHeight: '1.4' }],
        base: ['1rem', { lineHeight: '1.5' }],
        lg: ['1.25rem', { lineHeight: '1.4' }],
        xl: ['1.5rem', { lineHeight: '1.3' }],
        '2xl': ['2rem', { lineHeight: '1.2' }],
      },
      borderRadius: {
        page: '20px',
        card: '14px',
        chip: '999px',
      },
    },
  },
  plugins: [],
};
