import { test, expect } from '@playwright/test';

test('a denied gamepad permission leaves the keyboard and race loop usable', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => {
    window.padReads = 0;
    Object.defineProperty(navigator, 'getGamepads', {
      value() { window.padReads++; throw new DOMException('Gamepad access denied', 'SecurityError'); }
    });
  });
  await page.goto('/');
  await page.locator('#mode-select').selectOption('practice');
  await page.locator('#start-race').click();
  await page.keyboard.down('KeyW');
  await expect.poll(async () => Number(await page.locator('#hud-speed').textContent()),
    { timeout: 18000 }).toBeGreaterThan(5);
  await page.keyboard.up('KeyW');
  await page.locator('#pause-button').click();
  await expect(page.locator('#pause-overlay')).toBeVisible();
  expect(await page.evaluate(() => window.padReads)).toBe(1);
  expect(errors).toEqual([]);
});
