import os from 'node:os';
import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  cacheDir: path.join(os.tmpdir(), 'dischargesathi-vite-cache'),
  define: {
    global: 'globalThis',
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('amazon-cognito-identity-js')) return 'vendor-cognito';
          if (id.includes('framer-motion') || id.includes('motion-')) return 'vendor-motion';
          if (id.includes('lottie-react') || id.includes('lottie-web')) return 'vendor-lottie';
        },
      },
    },
  },
  server: {
    port: 5173,
    host: '127.0.0.1',
  },
});
