import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// /api/* is forwarded to the PHP folder in XAMPP, so the browser sees one origin
// and the session cookie works without any CORS setup.
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost/clinic_system/clinic-system/clinic-system/clinic-api',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
    },
  },
});
