// The production build, as a family gets it: the first visit downloads everything, the
// parent screen says when that is done, and then the app opens and has its sounds with
// the connection off. Once, at the tablet size: it is about the service worker, not layout.

import { expect, test } from '@playwright/test';
import { BUILD_PORT } from '../playwright.config.ts';
import { shot } from './robot.ts';
import ui from '../src/content/ui.el.json' with { type: 'json' };

const APP = `http://localhost:${BUILD_PORT}/`;

test('ready without internet once the parent screen says so', async ({ page, context }, info) => {
  test.skip(info.project.name !== 'tablet-sideways', 'once is enough');
  test.setTimeout(5 * 60_000);

  await page.goto(APP);
  await page.locator('.go').click({ timeout: 60_000 });
  await page.locator('.parent-lock').click();
  const question = await page.locator('.gate-question').innerText();
  const [a, b] = (question.match(/\d+/g) ?? []).map(Number);
  for (const d of String(a! * b!)) await page.locator(`.numpad-key:text-is("${d}")`).click();
  await page.locator('.numpad-key--ok').click();
  // downloading first, or already done on a fast machine; never failed
  await expect(page.getByText(ui['parent.offline.ready'])).toBeVisible({ timeout: 180_000 });
  await expect(page.getByText(ui['parent.offline.failed'])).toHaveCount(0);
  await shot(page, info, 'offline ready');

  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('.go')).toBeVisible({ timeout: 30_000 });
  // every clip came down with it, and plays from the device
  const clips = await page.evaluate(async () => {
    const urls = (await Promise.all((await caches.keys()).map(async (k) => (await (await caches.open(k)).keys()).map((r) => r.url)))).flat();
    const mp3 = urls.filter((u) => u.includes('.mp3'));
    const one = await fetch(mp3[0]!);
    return { count: mp3.length, status: one.status, bytes: (await one.arrayBuffer()).byteLength };
  });
  expect(clips.count).toBeGreaterThan(500);
  expect(clips.status).toBe(200);
  expect(clips.bytes).toBeGreaterThan(1000);
  await page.locator('.go').click();
  await expect(page.locator('.home-body')).toBeVisible();
  await shot(page, info, 'offline home');
});
