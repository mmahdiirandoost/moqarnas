import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'REACT_APP_');
  return {
    plugins: [react()],
    define: {
      'process.env.REACT_APP_API_URL': JSON.stringify(env.REACT_APP_API_URL || ''),
      'process.env.PUBLIC_URL': JSON.stringify(''),
    },
    build: { outDir: 'build' },
    server: {
      proxy: { '/api': process.env.API_PROXY_TARGET || 'http://localhost:8000' },
      watch: { usePolling: process.env.CHOKIDAR_USEPOLLING === 'true' },
    },
  };
});
