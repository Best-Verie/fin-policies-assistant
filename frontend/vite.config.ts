import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // GitHub Pages serves the site from /<repo>/, so the deploy workflow sets VITE_BASE.
  base: process.env.VITE_BASE ?? '/',
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    // Forward /api calls to FastAPI so the browser sees one origin in dev.
    proxy: {
      // 127.0.0.1, not localhost: on Windows Node may try IPv6 first and uvicorn listens on IPv4.
      '/api': 'http://127.0.0.1:8000',
    },
  },
})
