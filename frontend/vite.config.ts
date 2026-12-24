import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
import { loadEnv } from 'vite';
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

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [react(), prePaintTheme()],
    server: {
      proxy: {
        '/api': env.VITE_API_PROXY_TARGET ?? 'http://localhost:3001',
      },
    },
    test: {
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.ts'],
    },
  };
});
