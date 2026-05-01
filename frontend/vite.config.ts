import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],

  server: {
    // Bind to all interfaces so the container port is reachable from the host
    host: '0.0.0.0',
    port: 5173,

    // Proxy /api/* → NestJS backend running in the same Docker network.
    // Inside Docker Compose, service hostnames resolve by service name.
    proxy: {
      '/api': {
        target: 'http://backend:3000',
        changeOrigin: true,
        // Uncomment the line below to strip /api from upstream requests:
        // rewrite: (path) => path.replace(/^\/api/, ''),
      },
    },

    // Allow HMR WebSocket to reconnect after container restarts
    watch: {
      usePolling: true,  // Required on some Windows/WSL2 setups
      interval: 1000,
    },
  },
});
