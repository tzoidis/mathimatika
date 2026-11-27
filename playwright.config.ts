// The robot player (e2e/): plays every exercise and a whole session on the local dev
// server, in the Edge already on this computer, at phone and tablet sizes. Local only:
// not part of CI, nothing is uploaded. `npm run play-all`, then `npm run play-report`
// for the screenshots (also as files in play-shots/). PLAY=full plays every stage of
// every exercise at every size (slow); the default is a quicker sweep (e2e/exercises.spec.ts).

import { defineConfig } from '@playwright/test';

const PORT = 5198;
/** the production build with its service worker, for e2e/offline.spec.ts (the dev server has none) */
export const BUILD_PORT = 5199;

export default defineConfig({
  testDir: 'e2e',
  timeout: 20 * 60_000,
  workers: 2,
  reporter: [['html', { outputFolder: 'play-report', open: 'never' }], ['list']],
  expect: { timeout: 15_000 },
  outputDir: 'test-results',
  use: {
    baseURL: `http://localhost:${PORT}/`,
    channel: 'msedge',
    headless: true,
    hasTouch: true,
    reducedMotion: 'reduce',
    // a step that waits this long is stuck: fail there, with a screenshot, not at the test's end
    actionTimeout: 15_000,
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'phone-upright', use: { viewport: { width: 360, height: 640 } } },
    { name: 'phone-sideways', use: { viewport: { width: 740, height: 360 } } },
    { name: 'tablet-upright', use: { viewport: { width: 768, height: 1024 } } },
    { name: 'tablet-sideways', use: { viewport: { width: 1024, height: 768 } } },
    { name: 'big-tablet-sideways', use: { viewport: { width: 1366, height: 1024 } } },
    { name: 'big-tablet-upright', use: { viewport: { width: 800, height: 1280 } } },
  ],
  webServer: [
    {
      command: `npx vite --port ${PORT} --strictPort`,
      url: `http://localhost:${PORT}/`,
      reuseExistingServer: true,
      timeout: 180_000,
    },
    {
      // its own folder, so the robot never touches dist/
      command: `npx vite build --outDir play-dist --emptyOutDir && npx vite preview --outDir play-dist --port ${BUILD_PORT} --strictPort`,
      url: `http://localhost:${BUILD_PORT}/`,
      reuseExistingServer: true,
      timeout: 300_000,
    },
  ],
});
