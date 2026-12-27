import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
import { loadEnv } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

// Relative on purpose: the config is loaded by Node before workspace packages can be compiled.
import { renderPrePaintScript } from '../shared/src/theme/theme';

/** Puts the theme script in the page head so the stored theme applies before the first paint. */
function prePaintTheme(): Plugin {
  return {
    name: 'pre-paint-theme',
    transformIndexHtml: (html) =>
      html.replace('<!--pre-paint-script-->', `<script>${renderPrePaintScript()}</script>`),
  };
}

const { version } = JSON.parse(
  readFileSync(new URL('../package.json', import.meta.url), 'utf8'),
) as { version: string };

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    define: { __APP_VERSION__: JSON.stringify(version) },
    plugins: [
      react(),
      prePaintTheme(),
      VitePWA({
        // 'prompt' so a new version never reloads the page (and a game) without the player's consent.
        registerType: 'prompt',
        injectRegister: false,
        includeAssets: ['favicon.svg', 'icons/apple-touch-icon.png'],
        manifest: {
          name: 'Sudoku',
          short_name: 'Sudoku',
          description: 'Sudoku with four graded difficulty levels, hints, achievements and themes.',
          start_url: '/',
          scope: '/',
          display: 'standalone',
          orientation: 'portrait',
          theme_color: '#f2f2f7',
          background_color: '#f2f2f7',
          icons: [
            { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
            {
              src: '/icons/icon-maskable-512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          // The app shell: scripts, styles, the page, icons and fonts.
          globPatterns: ['**/*.{js,css,html,svg,png,webmanifest,woff2}'],
          // Only other sites show the link preview, so devices do not download it.
          globIgnores: ['og.png'],
          cleanupOutdatedCaches: true,
          navigateFallback: 'index.html',
          // API calls are never answered with the page.
          navigateFallbackDenylist: [/^\/api\//],
          runtimeCaching: [
            {
              // Where the browser has Background Sync, a game that could not be sent is sent when
              // the connection returns, even with the app closed. The app's own queue sends it
              // too; the server takes each game once.
              urlPattern: /\/api\/games(\/import)?$/,
              method: 'POST',
              handler: 'NetworkOnly',
              options: {
                backgroundSync: {
                  name: 'unsent-games',
                  options: { maxRetentionTime: 7 * 24 * 60 },
                },
              },
            },
            {
              // The only API response that is cached: public puzzle data, network first so it is
              // always fresh when online. Nothing else under /api is ever stored.
              urlPattern: ({ url, request }) =>
                request.method === 'GET' && url.pathname === '/api/puzzles',
              handler: 'NetworkFirst',
              options: {
                cacheName: 'api-puzzles',
                networkTimeoutSeconds: 4,
                expiration: { maxEntries: 30, maxAgeSeconds: 7 * 24 * 60 * 60 },
                cacheableResponse: { statuses: [200] },
              },
            },
          ],
        },
      }),
    ],
    server: {
      proxy: {
        // The host is passed on as the browser sent it, so the API's same-origin check holds.
        '/api': {
          target: env.VITE_API_PROXY_TARGET ?? 'http://localhost:3001',
          changeOrigin: false,
        },
      },
    },
    test: {
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.ts'],
      alias: {
        // The service worker is not available in tests; the hook's module is replaced by a stub.
        'virtual:pwa-register': fileURLToPath(
          new URL('./src/test/pwa-register-stub.ts', import.meta.url),
        ),
      },
    },
  };
});
