import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { browserCheck, OLD_BROWSER } from './src/app/browserCheck.ts';
import ui from './src/content/ui.el.json' with { type: 'json' };

/** The check of src/app/browserCheck.ts, inlined before the app so it runs even where the app cannot. */
const oldBrowserCheck = {
  name: 'old-browser-check',
  transformIndexHtml: () => [
    {
      tag: 'script',
      injectTo: 'body' as const,
      children: `(${browserCheck.toString()})(window, ${JSON.stringify({ title: ui['start.failed.title'], body: ui['start.old.body'] })}, ${JSON.stringify(OLD_BROWSER)});`,
    },
  ],
};

export default defineConfig({
  // relative paths: the same build works at a domain root or a subpath (GitHub Pages)
  base: './',
  // the link back to miaidea.gr on the start screen (src/ui/MiaideaLink.tsx); kept out of
  // src/ so the no-network rule (src/repoRules.test.ts) keeps catching real requests
  define: { __MIAIDEA_URL__: JSON.stringify('https://miaidea.gr/') },
  // older tablets and phones too (src/app/browserSupport.ts says why each floor): an iPad
  // Air 2 or mini 4 stays on iOS 15, an Android 6-7 tablet on the last Chrome it got.
  // Syntax is lowered to these; the CSS features below them have fallbacks.
  build: {
    target: ['chrome105', 'edge105', 'firefox126', 'safari15.4'],
    cssTarget: ['chrome105', 'edge105', 'firefox126', 'safari15.4'],
  },
  plugins: [
    react(),
    oldBrowserCheck,
    VitePWA({
      // never swap versions on its own: the app applies an update only on the start
      // screen or from the parent screen, never in the middle of a round
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['icon.svg', 'favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        // its own identity: Glossa is installed from the same origin (tzoidis.github.io)
        id: '/mathimatika/',
        name: 'Μαθηματικά',
        short_name: 'Μαθηματικά',
        lang: 'el',
        dir: 'ltr',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'any',
        background_color: '#fdf8ee',
        theme_color: '#2563a8',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // everything the app needs offline, including bundled recordings
        globPatterns: ['**/*.{js,css,html,svg,png,ico,json,woff2,mp3,m4a,aac,ogg,webm,wav}'],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
      },
      devOptions: { enabled: false },
    }),
  ],
  test: {
    include: ['src/**/*.test.{ts,tsx}', 'scripts/**/*.test.ts'],
    // property tests sweep every generator × level × seed
    testTimeout: 30_000,
  },
});
