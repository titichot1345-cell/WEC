import { test, expect } from '@playwright/test';

test('reconnected triggers drive immediately but held buttons need a fresh press', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => {
    window.padState = { connected: false, buttonsHeld: false, reads: 0, id: 'test' };
    Object.defineProperty(navigator, 'getGamepads', {
      value() {
        const state = window.padState;
        state.reads++;
        if (!state.connected) return [null, null];
        const buttons = Array.from({ length: 10 }, (_, index) => ({
          pressed: index === 7 || (state.buttonsHeld && (index === 3 || index === 9)),
          value: Number(index === 7)
        }));
        return [null, { connected: true, index: 1, id: state.id, axes: [0], buttons }];
      }
    });
  });
  await page.goto('/');
  await page.locator('#mode-select').selectOption('practice');
  await page.locator('#start-race').click();
  await page.waitForFunction(() => window.padState.reads > 0);
  const camera = page.locator('#camera-button');
  const view = await camera.textContent();
  await page.evaluate(() => Object.assign(window.padState, { connected: true, buttonsHeld: true }));
  await expect.poll(async () => Number(await page.locator('#hud-speed').textContent()),
    { timeout: 18000 }).toBeGreaterThan(5);
  await expect(camera).toHaveText(view);
  await expect(page.locator('#pause-overlay')).toBeHidden();

  // Observe at least one poll in each state, independent of graphics speed.
  for (const connected of [false, true]) {
    await page.evaluate(connected => Object.assign(window.padState, { connected, reads: 0 }), connected);
    await page.waitForFunction(() => window.padState.reads > 0);
  }
  await expect(camera).toHaveText(view);
  await expect(page.locator('#pause-overlay')).toBeHidden();
  await page.evaluate(() => Object.assign(window.padState, { buttonsHeld: false, reads: 0 }));
  await page.waitForFunction(() => window.padState.reads > 0);
  await page.evaluate(() => { window.padState.buttonsHeld = true; });
  await expect(page.locator('#pause-overlay')).toBeVisible();
  await expect(camera).toHaveText(view);
  // While paused the game does not poll. Replace the pad in the same slot,
  // keeping both pause and camera held across the first resumed frames.
  await page.evaluate(() => Object.assign(window.padState, { id: 'replacement', reads: 0 }));
  await page.locator('#resume-button').click();
  await page.waitForFunction(() => window.padState.reads >= 2);
  await expect(page.locator('#pause-overlay')).toBeHidden();
  await expect(camera).toHaveText(view);
  await page.evaluate(() => Object.assign(window.padState, { buttonsHeld: false, reads: 0 }));
  await page.waitForFunction(() => window.padState.reads > 0);
  await page.evaluate(() => { window.padState.buttonsHeld = true; });
  await expect(page.locator('#pause-overlay')).toBeVisible();
  await expect(camera).toHaveText(view);
  expect(errors).toEqual([]);
});
