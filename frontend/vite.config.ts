import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Puertos de Planificación (infra/local/apps.json del Shell): web 5193, API 8103.
// Siempre localhost, nunca 127.0.0.1: la cookie del Shell depende del host.
const API = 'http://localhost:8103'

export default defineConfig({
  plugins: [react()],
  server: {
    host: 'localhost',
    port: 5193,
    strictPort: true,
    // El navegador solo habla con Vite; Vite reenvía al backend (mismo origen,
    // sin CORS y con las cookies de la app).
    proxy: {
      '/api': API,
      '/salud': API,
      '/.well-known': API,
      // Con barra: sin ella, Vite también mandaría /administracion al backend.
      '/admin/': API,
      '/static': API,
    },
  },
})
