import {test,expect} from '@playwright/test';

test('cup entry, restart, retirement, resume and reset',async({page})=>{
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('dialog',dialog=>dialog.accept());
  await page.setViewportSize({width:390,height:844});
  await page.goto('/');
  const click=id=>page.locator('#'+id).click();
  await page.locator('#mode-select').selectOption('practice');
  await page.locator('#track-select').selectOption('3');
  await click('open-cup');
  await expect(page.locator('#cup-events li')).toHaveCount(7);
  expect(await page.locator('#cup').evaluate(n=>n.scrollWidth<=n.clientWidth)).toBe(true);
  await click('cup-start');
  await expect(page.locator('#hud-position')).toContainText('/6');
  await click('pause-button');
  await click('restart-button');
  await click('pause-button');
  await click('retire');
  await expect(page.locator('#cup-result')).toContainText('+0 PTS');
  await click('results-restart');
  await expect(page.locator('#cup-events li.current')).toContainText('Laguna Seca');
  await click('close-cup');
  await expect(page.locator('#preview-track')).toHaveText('Le Mans');
  await page.reload();
  await click('open-cup');
  await expect(page.locator('#cup-events li').first()).toContainText('DNF');
  await click('cup-start');
  await expect(page.locator('#hud-track')).toContainText('LAGUNA SECA');
  await click('pause-button');
  await click('quit-button');
  await click('open-cup');
  await expect(page.locator('#cup-start')).toContainText('2 / 7');
  await click('cup-reset');
  await expect(page.locator('#cup-start')).toContainText('1 / 7');
  expect(errors).toEqual([]);
});

test('completed save displays champion and prevents an eighth race',async({page})=>{
  await page.goto('/');
  await page.evaluate(()=>{
    const order=['ai-3','player','ai-0','ai-1','ai-2','ai-4'];
    const rounds=['clayridge','laguna-seca','spa','fuji','portimao','catalunya','le-mans']
      .map(track=>({track,order,retired:false}));
    localStorage.setItem('diao-cup-v1',JSON.stringify({car:'gt07',difficulty:.95,laps:1,rounds}));
  });
  await page.reload();
  await page.locator('#open-cup').click();
  await expect(page.locator('#cup-info')).toContainText('CHAMPION — DRIVER 04');
  await expect(page.locator('#cup-board li.current')).toContainText('126');
  await expect(page.locator('#cup-start')).toBeHidden();
});

test('low quality reduces rendering resolution without shrinking the HUD',async({page})=>{
  await page.setViewportSize({width:800,height:600});
  await page.goto('/');
  await page.locator('#open-settings').click();
  await page.locator('#quality-select').selectOption('low');
  await page.locator('#save-settings').click();
  await expect.poll(()=>page.locator('#scene').evaluate(c=>[c.width,c.clientWidth])).toEqual([600,800]);
});
