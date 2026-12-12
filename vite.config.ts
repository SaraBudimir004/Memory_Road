import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    // Zahtjevi na /api idu backendu (backend/server.js), pa radi i s mobitela u istoj mreži.
    proxy: { '/api': 'http://localhost:3001' },
  },
})
