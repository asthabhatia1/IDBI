import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Vercel build: base='/' so asset paths are /assets/... (not /static/assets/...)
// Output goes to ../public which Vercel serves as the root
export default defineConfig({
  plugins: [react(), tailwindcss()],
  base: '/',
  build: {
    outDir: '../public',
    emptyOutDir: true
  }
})
