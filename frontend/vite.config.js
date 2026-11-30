import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// API_URL lets you point the dev proxy at a different backend
const target = process.env.API_URL || 'http://localhost:3000';

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy: { '/api': target } },
});
