// What the robot player does on a page: answer like a child (sometimes wrong, then right),
// and check what a parent would notice: errors, a round that never ends, something off
// the screen, a button too small for a finger.

import { expect, type Page, type TestInfo } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** Every exercise the app plays, from the app's own list. */
export function exerciseIds(): string[] {
  const script = fileURLToPath(new URL('./list-exercises.ts', import.meta.url));
  return JSON.parse(execFileSync(process.execPath, [script], { encoding: 'utf8' })) as string[];
}

/** Errors from the page, collected for the whole test. */
export function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console: ${m.text().slice(0, 200)}`);
  });
  return errors;
}

export interface LayoutOptions {
  /** the screen may scroll up and down by design (Workshop, parent) */
  scrolls?: boolean;
}

/** Layout checks a parent would notice; soft, so the robot carries on and lists them all. */
export async function checkLayout(page: Page, where: string, options: LayoutOptions = {}): Promise<void> {
  const found = await page.evaluate(({ scrolls }) => {
    const de = document.documentElement;
    const w = de.clientWidth;
    const h = de.clientHeight;
    const issues: string[] = [];
    if (de.scrollWidth > w + 1) issues.push(`wider than the screen: ${de.scrollWidth} > ${w}`);
    if (!scrolls && de.scrollHeight > h + 1) issues.push(`taller than the screen: ${de.scrollHeight} > ${h}`);
    // anything cut off at an edge (centred content is clipped on both sides, so scroll sizes miss it)
    const out = [...document.querySelectorAll<HTMLElement>('main *:not(svg *)')]
      .filter((e) => {
        const r = e.getBoundingClientRect();
        if (r.width === 0 || r.height === 0 || getComputedStyle(e).visibility === 'hidden') return false;
        return r.left < -1 || r.right > w + 1 || (!scrolls && (r.top < -1 || r.bottom > h + 1));
      })
      .map((e) => (e.getAttribute('class') ?? e.tagName).split(' ')[0]);
    if (out.length) issues.push(`off the screen: ${[...new Set(out)].slice(0, 6).join(', ')}`);
    const small = [...document.querySelectorAll('main button')]
      .filter((b) => !b.closest('.parent-gate, .parent, .start'))
      .map((b) => b.getBoundingClientRect())
      .filter((r) => r.width > 0 && (r.width < 43.5 || r.height < 43.5))
      .map((r) => `${Math.round(r.width)}x${Math.round(r.height)}`);
    if (small.length) issues.push(`buttons under 44px: ${[...new Set(small)].join(', ')}`);
    return issues;
  }, options);
  expect.soft(found, `${where}: layout`).toEqual([]);
}

/** The smallest child button on screen, to see how big the targets are at each size. */
export async function smallestButton(page: Page): Promise<number> {
  return page.evaluate(() => {
    const sizes = [...document.querySelectorAll('main button')]
      .map((b) => b.getBoundingClientRect())
      .filter((r) => r.width > 0)
      .map((r) => Math.min(r.width, r.height));
    return sizes.length ? Math.round(Math.min(...sizes)) : 0;
  });
}

/** A screenshot in the report, and as a file under play-shots/<screen size>/ to browse. */
export async function shot(page: Page, info: TestInfo, name: string, fullPage = false): Promise<void> {
  const body = await page.screenshot({ fullPage });
  await info.attach(name, { body, contentType: 'image/png' });
  const dir = new URL(`../play-shots/${info.project.name}/`, import.meta.url);
  mkdirSync(dir, { recursive: true });
  writeFileSync(new URL(`${name.replace(/[^\p{L}\p{N}=,.() -]+/gu, '_')}.png`, dir), body);
}

export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const KEYPAD = ['keypad'];
const TILES = ['choice', 'group', 'pictures', 'week', 'heavier'];

const tap = (page: Page, selector: string) =>
  page
    .locator(selector)
    .first()
    .click({ timeout: 2000 })
    .catch(() => {});

/**
 * One move in whatever question is on screen: now and then a wrong one, as a child
 * would, otherwise the right answer through the screen (keys, tiles), or, for the
 * manipulatives, through the dev hook. False when there was nothing to do yet (a demo,
 * the calm pause, the round still loading).
 */
export async function answerStep(page: Page, rng: () => number): Promise<boolean> {
  const state = await page.evaluate(() => {
    const hook = window.__mathRobot;
    const busy = !!document.querySelector('.calm, .tap-demo') || !!document.querySelector('.manipulative-answer:not(:has(> .icon-button))');
    return hook && !busy ? { answer: hook.answer, mode: hook.mode } : null;
  });
  if (!state) return false;
  const wrong = rng() < 0.3;

  if (KEYPAD.includes(state.mode)) {
    for (let i = 0; i < 3; i++) await tap(page, '.numpad-key[aria-label]:not(.numpad-key--ok)');
    const digits = wrong ? String(Math.floor(rng() * 10)) : state.answer;
    for (const d of digits) await tap(page, `.numpad-key:text-is("${d}")`);
    await tap(page, '.numpad-key--ok');
    return true;
  }

  if (TILES.includes(state.mode)) {
    const tiles = page.locator('.keypad-body [data-value]');
    if (wrong) {
      const n = await tiles.count();
      if (n) await tiles.nth(Math.floor(rng() * n)).click({ timeout: 2000 }).catch(() => {});
    } else await tap(page, `.keypad-body [data-value="${state.answer}"]`);
    return true;
  }

  // a manipulative: a few taps on it, like a child trying, then the answer
  if (wrong) {
    const parts = page.locator('.manipulative-answer button:not(.icon-button)');
    const n = await parts.count();
    for (let i = 0; i < 2 && n; i++) await parts.nth(Math.floor(rng() * n)).click({ timeout: 2000 }).catch(() => {});
    await tap(page, '.manipulative-answer > .icon-button');
  } else {
    await page.evaluate((a) => window.__mathRobot?.submit(a), state.answer);
  }
  return true;
}

/** Writes settings and child fields straight into the app's database, then reloads. */
export async function setUp(page: Page, settings: Record<string, unknown>, child: Record<string, unknown> = {}, items: string[] = []): Promise<void> {
  await page.locator('.go').waitFor({ timeout: 60_000 });
  await page.evaluate(
    async ({ settings, child, items }) => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const r = indexedDB.open('mathimatika');
        r.onsuccess = () => resolve(r.result);
        r.onerror = () => reject(r.error);
      });
      const tx = db.transaction(['settings', 'children', 'world'], 'readwrite');
      const first = (name: string) =>
        new Promise<Record<string, unknown>>((resolve) => {
          const q = tx.objectStore(name).getAll();
          q.onsuccess = () => resolve(q.result[0]);
        });
      const s = await first('settings');
      const c = await first('children');
      tx.objectStore('settings').put({ ...s, ...settings });
      tx.objectStore('children').put({ ...c, ...child });
      items.forEach((id, i) => tx.objectStore('world').put({ id: `${String(c.id)}:${id}`, childId: c.id, itemId: id, placedAt: i + 1 }));
      await new Promise((r) => (tx.oncomplete = r));
      db.close();
    },
    { settings, child, items },
  );
  await page.reload();
}

declare global {
  interface Window {
    __mathRobot?: { answer: string; mode: string; submit(input: string): void };
  }
}
