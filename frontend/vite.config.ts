import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      // Forward all /api/* to NestJS in dev — matches the nginx /api/ block in prod.
      // Both environments see identical request paths: /api/auth/..., /api/users, etc.
      '/api': { target: 'http://localhost:3000', changeOrigin: true },
    },
  },
})
