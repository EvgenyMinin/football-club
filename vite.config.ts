import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';
import tsconfigPaths from 'vite-tsconfig-paths';
import { VitePWA } from 'vite-plugin-pwa';

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    tsconfigPaths(),
    VitePWA({
      registerType: 'autoUpdate', // Автоматически обновлять приложение при выходе новой версии
      includeAssets: ['favicon.ico', 'apple-touch-icon.png'], // Файлы, которые нужно кэшировать
      manifest: {
        name: 'Football club',
        short_name: 'Футбол', // Короткое имя для иконки на рабочем столе
        description: 'Запись на тренировки и статистика игроков',
        theme_color: '#0f172a', // Цвет статус-бара (в тон вашему тёмному дизайну)
        background_color: '#0f172a', // Цвет фона при загрузке (splash screen)
        display: 'standalone', // Открывать как отдельное приложение (без адресной строки)
        orientation: 'portrait', // Фиксируем вертикальную ориентацию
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
