import { test, expect } from '@playwright/test';

test('menu keystrokes never change the camera or preload a manual shift', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await page.locator('#mode-select').selectOption('practice');
  await page.locator('#start-race').click();
  const view = page.locator('#camera-button');
  await expect(view).toBeVisible();
  const original = await view.textContent();
  await page.locator('#pause-button').click();
  await page.keyboard.press('KeyC');
  await expect(view).toHaveText(original);
  await page.locator('#pause-settings').click();
  await page.keyboard.press('KeyC');
  await expect(view).toHaveText(original);
  await page.locator('#transmission-select').selectOption('manual');
  await page.locator('#save-settings').click();
  const pausedTime = await page.locator('#hud-time').textContent();
  await page.keyboard.down('KeyE');
  await page.keyboard.press('Escape');
  await expect(page.locator('#pause-overlay')).toBeHidden();
  await page.keyboard.down('KeyE'); // old key repeating
  await expect(page.locator('#hud-time')).not.toHaveText(pausedTime);
  await expect(page.locator('#hud-gear')).toHaveText('1');
  await page.keyboard.up('KeyE');
  await page.keyboard.press('KeyE');
  await expect(page.locator('#hud-gear')).toHaveText('2');
  await page.keyboard.press('KeyC');
  await expect(view).not.toHaveText(original);
  expect(errors).toEqual([]);
});
