import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Código React en frontend/, build en frontend/dist (lo sirve Express).
// En desarrollo (npm run dev:front) las llamadas a /api se redirigen al backend en :3000.
export default defineConfig({
  root: 'frontend',
  plugins: [react()],
  server: { proxy: { '/api': 'http://localhost:3000' } }
});
