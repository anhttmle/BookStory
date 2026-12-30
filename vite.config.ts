import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

const root = fileURLToPath(new URL('.', import.meta.url)).replace(/\/$/, '');

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'API_');
  const proxy = {
    '/api': { target: `http://127.0.0.1:${env.API_PORT || 8787}`, ws: true },
  };

  return {
    base: './',
    plugins: [react()],
    server: {
      port: 5173,
      proxy,
      fs: {
        deny: [
          '.env',
          '.env.*',
          '*.{crt,pem,key,p12,pfx,cer,der}',
          '.npmrc',
          '.yarnrc.yml',
          '**/.git/**',
          `${root}/data/**`,
          `${root}/models/**`,
          `${root}/server/**`,
        ],
      },
      watch: { ignored: [`${root}/data/**`, `${root}/models/**`] },
    },
    preview: { proxy },
  };
});
