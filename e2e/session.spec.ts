// A whole session as the child lives it, at each screen size: «Πάμε!», home, three
// rounds with their first-time demos, the musical chain and the breaks, the end, the
// Workshop filling its first room (the celebration), then the parent's gate and screen.
// Audio is silent (?fast).

import { expect, test, type Page } from '@playwright/test';
import { answerStep, checkLayout, seeded, setUp, shot, watchErrors } from './robot.ts';

/** the last chapter: every exercise is open */
const CHAPTER = '64';
/** moves and waits allowed for the whole session before it counts as stuck */
const MAX_STEPS = 600;
/** all of the first room but one, so the session's stars fill it */
const ALMOST_FULL = ['bench', 'lamp', 'toolbox', 'clock', 'shelf', 'scale', 'flowers', 'stall', 'basket', 'cashbox', 'bird'];

const visible = (page: Page, selector: string) =>
  page
    .locator(selector)
    .first()
    .isVisible()
    .catch(() => false);

test('a whole session, from «Πάμε!» to the parent screen', async ({ page }, info) => {
  const errors = watchErrors(page);
  await page.goto('./?fast');
  // roundsPlayed 0: this session's mix is the musical chain
  await setUp(page, { upToUnit: CHAPTER, dailyLimitMinutes: 600, seenDemos: [] }, { roundsPlayed: 0, stars: 2 }, ALMOST_FULL);

  await page.locator('.go').waitFor();
  await checkLayout(page, 'start');
  await shot(page, info, 'start');
  await page.locator('.go').click();

  await page.locator('.home-body').waitFor();
  await checkLayout(page, 'home');
  await shot(page, info, 'home');
  await page.locator('.home-body .icon-button--primary').click();

  const rng = seeded(11);
  const seen = new Set<string>();
  let steps = 0;
  let rounds = 0;
  while (!(await visible(page, 'main.done')) && steps++ < MAX_STEPS) {
    if (await visible(page, '.tempo-choice')) {
      await checkLayout(page, 'musical chain: tempo');
      await shot(page, info, 'musical chain, tempo');
      await page.locator('.tempo-tile').last().click();
    } else if (await visible(page, '.break')) {
      if (!seen.has('break')) {
        seen.add('break');
        await checkLayout(page, 'break');
        await shot(page, info, 'break');
      }
      await page.locator('.break .icon-button--primary').click();
      seen.delete('round');
    } else if (await visible(page, '.keypad-round')) {
      if (!seen.has('round')) {
        seen.add('round');
        rounds++;
        await page.waitForTimeout(300);
        await checkLayout(page, `round ${rounds}`);
        await shot(page, info, `round ${rounds}`);
      }
      if (!(await answerStep(page, rng))) await page.waitForTimeout(200);
      else await page.waitForTimeout(80);
    } else {
      await page.waitForTimeout(200);
    }
  }
  if (steps >= MAX_STEPS) {
    await shot(page, info, 'stuck');
    console.log(errors.join(' || '));
  }
  expect(steps, 'the session reached its end').toBeLessThan(MAX_STEPS);
  expect(rounds, 'rounds played').toBe(3);

  await page.waitForTimeout(800);
  await checkLayout(page, 'end of the session');
  await shot(page, info, 'end of the session');

  // the Workshop: the last thing of the first room fills it
  await page.locator('.done-actions .icon-button--primary').click();
  await page.locator('.workshop-scene').waitFor();
  await page.waitForTimeout(500);
  await checkLayout(page, 'Workshop', { scrolls: true });
  await shot(page, info, 'Workshop');
  // a thing answers a tap
  await page.locator('.workshop-thing').last().click();
  await expect(page.locator('.workshop-thing.react')).toHaveCount(1);
  await shot(page, info, 'Workshop, a tap');
  await page.locator('button.workshop-choice').first().click();
  await page.locator('.celebration').waitFor();
  await page.waitForTimeout(1800);
  await checkLayout(page, 'celebration', { scrolls: true });
  await shot(page, info, 'celebration');
  await page.locator('.celebration').click();
  await page.locator('.goal-stop--now').waitFor();
  await checkLayout(page, 'Workshop, next room', { scrolls: true });
  await shot(page, info, 'Workshop, next room');

  // home, then the parent's gate (a multiplication, typed on our keys) and screen
  await page.locator('.workshop .top-bar .icon-button').first().click();
  await page.locator('.parent-lock').click();
  const question = await page.locator('.gate-question').innerText();
  const [a, b] = (question.match(/\d+/g) ?? []).map(Number);
  await checkLayout(page, 'parent gate');
  await shot(page, info, 'parent gate');
  for (const d of String(a! * b!)) await page.locator(`.numpad-key:text-is("${d}")`).click();
  await page.locator('.numpad-key--ok').click();
  const install = page.locator('.parent-card.install button');
  await install.or(page.locator('.parent-card').first()).first().waitFor();
  if (await install.count()) await install.click();
  await page.waitForTimeout(800);
  await checkLayout(page, 'parent screen', { scrolls: true });
  await shot(page, info, 'parent screen', true);

  expect(errors, 'errors on the page').toEqual([]);
});
