/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import path from 'path';

export default defineConfig({
  define: {
    // Cache-buster for the persisted query cache (lib/queryPersistence.ts): a
    // new release may change response shapes, so it must not read an old one's.
    'import.meta.env.VITE_BUILD_VERSION': JSON.stringify(process.env.BUILD_VERSION ?? 'dev'),
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // 'prompt': a new build never swaps in under a running session. The app
      // shows an "update available" toast and the user decides (lib/pwa.ts).
      registerType: 'prompt',
      // Registered from src/lib/pwa.ts so the code ships inside the bundled
      // entry chunk. The default inline registration snippet would violate the
      // `script-src 'self'` CSP.
      injectRegister: false,
      manifest: {
        id: '/',
        name: 'Schautrack',
        short_name: 'Schautrack',
        description:
          'Self-hostable nutrition tracker — log calories, macros, and weight, set goals, and track progress.',
        lang: 'en',
        dir: 'ltr',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        display_override: ['standalone'],
        orientation: 'portrait-primary',
        categories: ['health', 'fitness', 'lifestyle'],
        theme_color: '#f2f2f7',
        background_color: '#f2f2f7',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        shortcuts: [
          { name: 'Add food', url: '/today?add=1', icons: [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png' }] },
          { name: 'Weight goal', url: '/trends/goal', icons: [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png' }] },
        ],
      },
      workbox: {
        // App shell only. Account data must never sit in a service-worker cache
        // where a logout cannot reach it: the offline view of the data comes from
        // the persisted query cache, which is cleared on logout (lib/queryPersistence.ts).
        globPatterns: ['**/*.{js,css,html,woff2,png,webp,svg}'],
        // public/ files (icons, logos) live outside the Vite graph; precache the ones the shell uses.
        additionalManifestEntries: [
          { url: '/icon-192.png', revision: null },
          { url: '/icon-512.png', revision: null },
          { url: '/apple-touch-icon.png', revision: null },
        ],
        navigateFallback: '/index.html',
        // Server-handled GETs that must never be answered with the SPA shell.
        navigateFallbackDenylist: [
          /^\/api\//,
          /^\/events\//,
          /^\/auth\//,
          /^\/\.well-known\//,
          /^\/imprint\/.*\.svg$/,
          /^\/robots\.txt$/,
          /^\/sitemap\.xml$/,
        ],
        cleanupOutdatedCaches: true,
        // 'prompt' flow: the new worker waits until the page asks it to take over.
        skipWaiting: false,
        clientsClaim: false,
        // Keep large lazy chunks (barcode scanner) out of the precache; they are
        // fetched on demand like before.
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
      },
    }),
  ],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, 'src'),
    },
  },
  server: {
    port: 5173,
    // Only paths the SERVER answers (APIs, form posts, SSE, assets) are proxied.
    // Keys are anchored regexes because a plain prefix swallows SPA routes that
    // merely start with it: `/settings/link` would have eaten `/settings/linked`.
    // The same rule keeps SPA paths off every server GET path (see CLAUDE.md).
    proxy: {
      '/api': 'http://localhost:3000',
      '/events': {
        target: 'http://localhost:3000',
        // SSE needs no timeout
        timeout: 0,
      },
      '^/entries(/.*)?$': {
        target: 'http://localhost:3000',
        // `/entries/:id` is the old SPA path (now /today/entries/:id); the browser
        // sends HTML navigations there, which the SPA's LegacyRedirect handles.
        bypass: (req) => (req.headers.accept?.includes('text/html') ? '/index.html' : undefined),
      },
      '^/weight(/.*)?$': 'http://localhost:3000',
      '^/links(/.*)?$': 'http://localhost:3000',
      '^/settings/(export|import|macros|preferences|ai|password|link|email)(/.*)?$': {
        target: 'http://localhost:3000',
        bypass: (req) => (req.headers.accept?.includes('text/html') ? '/index.html' : undefined),
      },
      '^/2fa(/.*)?$': 'http://localhost:3000',
      '^/admin/.+$': 'http://localhost:3000',
      '^/delete$': {
        target: 'http://localhost:3000',
        bypass: (req) => (req.headers.accept?.includes('text/html') ? '/index.html' : undefined),
      },
      '/imprint/address.svg': 'http://localhost:3000',
      '/imprint/email.svg': 'http://localhost:3000',
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
  test: {
    // Two projects rather than one jsdom environment for everything, so the
    // original intent here survives: pure logic needs no DOM, and paying for
    // one on every `*.test.ts` would make the fast suite slow to no purpose.
    // The split is by file extension, which needs no per-file opt-in — a
    // component test is a .tsx, a logic test is a .ts.
    projects: [
      {
        extends: true,
        test: {
          name: 'logic',
          // Pure logic modules under src/lib need no DOM; keep the runner lean.
          environment: 'node',
          // tests/ holds build/dependency-boundary tests that read the lockfile
          // and node_modules via node builtins. They live outside src so
          // `tsc -b` (which includes only src and has no @types/node) stays
          // clean.
          include: ['src/**/*.test.ts', 'tests/**/*.test.ts'],
        },
      },
      {
        extends: true,
        test: {
          name: 'components',
          environment: 'jsdom',
          include: ['src/**/*.test.tsx'],
          setupFiles: ['./src/test/setup.ts'],
          // Testing Library's auto-cleanup relies on the global afterEach.
          globals: true,
        },
      },
    ],
  },
});
