// Every exercise, played to the end of a round like a child would, through the dev-only
// try page with silent audio. Default: stage 1 (the most pictures) at every screen size,
// plus stage 3 on the upright phone and the sideways tablet. PLAY=full: every stage at
// every size.

import { expect, test } from '@playwright/test';
import { answerStep, checkLayout, exerciseIds, seeded, shot, smallestButton, watchErrors } from './robot.ts';

const EXERCISES = exerciseIds();
const full = process.env.PLAY === 'full';
/** moves allowed for one round of five questions before it counts as stuck */
const MAX_STEPS = 120;

function levels(project: string): number[] {
  if (full) return [1, 2, 3];
  return project === 'phone-upright' || project === 'tablet-sideways' ? [1, 3] : [1];
}

test('the exercise list is the app\'s', () => {
  expect(EXERCISES.length).toBeGreaterThan(60);
});

for (const id of EXERCISES) {
  test(`plays ${id}`, async ({ page }, info) => {
    const errors = watchErrors(page);
    for (const level of levels(info.project.name)) {
      const where = `${id} stage ${level}`;
      await page.goto(`./?try=${id}&level=${level}&seed=1&fast`);
      const round = page.locator('main[data-seed="1"] .keypad-round');
      await round.waitFor({ timeout: 60_000 });
      await page.waitForTimeout(300);
      await checkLayout(page, where);
      await shot(page, info, `${where} start`);
      info.annotations.push({ type: 'smallest button', description: `${where}: ${await smallestButton(page)}px` });

      const rng = seeded(level * 7919 + id.length);
      let steps = 0;
      while ((await page.locator('main[data-seed="1"]').count()) && steps < MAX_STEPS) {
        if (!(await answerStep(page, rng))) await page.waitForTimeout(200);
        else await page.waitForTimeout(80);
        steps++;
        if (steps === 4) {
          await checkLayout(page, `${where}, playing`);
          await shot(page, info, `${where} playing`);
        }
      }
      expect.soft(steps, `${where}: the round ended`).toBeLessThan(MAX_STEPS);
      info.annotations.push({ type: 'round', description: `${where}: ${steps} moves` });
    }
    expect(errors, 'errors on the page').toEqual([]);
  });
}
