import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';
import tsconfigPaths from 'vite-tsconfig-paths';
import { VitePWA } from 'vite-plugin-pwa';

const git = (...args: string[]) =>
  execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));

const readRevision = () => {
  try {
    return git('rev-parse', 'HEAD');
  } catch {
    return process.env.VERCEL_GIT_COMMIT_SHA ?? 'local';
  }
};

const buildJson = JSON.stringify({ version, revision: readRevision() });

// https://vite.dev/config/
export default defineConfig({
  define: { __APP_BUILD__: buildJson },
  plugins: [
    {
      name: 'app-version',
      configureServer(server) {
        server.middlewares.use('/app-version.json', (_request, response) => {
          response.setHeader('Content-Type', 'application/json');
          response.setHeader('Cache-Control', 'no-store');
          response.end(buildJson);
        });
      },
      generateBundle() {
        this.emitFile({ type: 'asset', fileName: 'app-version.json', source: buildJson });
      },
    },
    react(),
    tailwindcss(),
    tsconfigPaths(),
    VitePWA({
      registerType: 'prompt',
      workbox: { globIgnores: ['**/app-version.json', '**/node_modules/**/*'] },
      includeAssets: ['favicon.ico', 'apple-touch-icon.png'], // Файлы, которые нужно кэшировать
      manifest: {
        name: 'Football club',
        short_name: 'Футбол', // Короткое имя для иконки на рабочем столе
        description: 'Запись на сборы и статистика игроков',
        theme_color: '#0f172a', // Цвет статус-бара (в тон вашему тёмному дизайну)
        background_color: '#0f172a', // Цвет фона при загрузке (splash screen)
        display: 'standalone', // Открывать как отдельное приложение (без адресной строки)
        orientation: 'any',
        start_url: '/',
        icons: [
          {
            src: 'pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable', // Адаптивная иконка для Android
          },
        ],
      },
    }),
  ],
  optimizeDeps: {
    include: ['@tanstack/react-table'],
  },
  server: {
    open: true,
  },
});
