import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // Expone el servidor en la red local para poder abrir /r/:code desde el cel.
    host: true,
    port: 5173,
  },
})
