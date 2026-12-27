import {test,expect} from '@playwright/test';
const errorsFor=page=>{const errors=[];page.on('pageerror',e=>errors.push(e.message));return errors};
async function load(page){await page.goto('/');await expect(page.locator('#start-race')).toBeVisible();await expect(page.locator('#scene-error')).toBeHidden();await expect(page.locator('.car-option')).toHaveCount(3);await expect(page.locator('#track-select option')).toHaveCount(7)}
test('desktop: WebGL, garage, race controls, pause, restart and settings',async({page})=>{
  const errors=errorsFor(page);await page.setViewportSize({width:1200,height:760});await load(page);
  expect(await page.locator('#scene').evaluate(c=>!!c.getContext('webgl2'))).toBe(true);
  await page.getByRole('button',{name:'GT3 DIAO GT-07'}).click();
  await expect(page.locator('#preview-name')).toHaveText('DIAO GT-07');
  await page.locator('#track-select').selectOption('1');await expect(page.locator('#preview-track')).toContainText('Laguna Seca');
  await page.locator('#mode-select').selectOption('endurance');await expect(page.locator('#mode-select')).toHaveValue('endurance');
  await page.locator('#track-select').selectOption({label:'Le Mans'});await expect(page.locator('#preview-track')).toContainText('Le Mans');
  await page.locator('#mode-select').selectOption('race');
  await page.locator('#track-select').selectOption('0');await page.locator('#weather-select').selectOption('wet');
  await page.locator('#start-race').click();await expect(page.locator('#hud')).toBeVisible();
  await expect(page.locator('#hud-weather')).toContainText('RAIN');
  await page.keyboard.down('KeyW');await expect.poll(async()=>Number(await page.locator('#hud-speed').textContent()),{timeout:18000}).toBeGreaterThan(6);await page.keyboard.up('KeyW');
  await page.locator('#camera-button').click();await expect(page.locator('#camera-button')).toHaveText('HOOD');
  await page.locator('#pause-button').click();await expect(page.locator('#pause-overlay')).toBeVisible();
  const before=await page.locator('#hud-time').textContent();await page.waitForTimeout(350);await expect(page.locator('#hud-time')).toHaveText(before);
  await page.locator('#pause-settings').click();await page.locator('#transmission-select').selectOption('manual');await page.locator('#volume-slider').fill('15');await page.locator('#save-settings').click();
  await page.locator('#resume-button').click();await page.keyboard.press('KeyE');await expect.poll(async()=>await page.locator('#hud-gear').textContent(),{timeout:10000}).toBe('2');
  await page.locator('#pause-button').click();await page.locator('#restart-button').click();await expect(page.locator('#hud-gear')).toHaveText('1');
  await page.locator('#pit-button').click();await expect(page.locator('#hud-pit')).toHaveText('PIT REQUESTED');
  await page.locator('#pause-button').click();await page.locator('#quit-button').click();await expect(page.locator('#menu')).toBeVisible();expect(errors).toEqual([]);
});
test('mobile viewport: touch throttle, brake, steering and layout',async({browser})=>{
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});const page=await context.newPage();const errors=errorsFor(page);
  try{await load(page);await page.locator('#mode-select').selectOption('practice');await page.locator('#start-race').click();await expect(page.locator('#touch-controls')).toBeVisible();
    const gas=page.getByRole('button',{name:'Accelerate'});await expect(gas).toBeVisible();
    const box=await gas.boundingBox();const cdp=await context.newCDPSession(page);await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:box.x+box.width/2,y:box.y+box.height/2}]});
    await expect.poll(async()=>Number(await page.locator('#hud-speed').textContent()),{timeout:18000}).toBeGreaterThan(5);await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await page.getByRole('button',{name:'Turn right'}).click();await page.getByRole('button',{name:'Brake'}).click();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    await page.locator('#pause-button').click();await expect(page.locator('#pause-overlay')).toBeVisible();
    const weather=await page.locator('#hud-weather').boundingBox();const board=await page.locator('#leaderboard').boundingBox();
    expect(weather && board && weather.y+weather.height<=board.y+1).toBe(true);expect(errors).toEqual([]);
  }finally{await context.close()}
});
test('performance: real frame progress and no JavaScript errors',async({page})=>{
  const errors=errorsFor(page);await page.setViewportSize({width:840,height:480});await load(page);await page.locator('#start-race').click();await expect.poll(async()=>await page.locator('#hud-time').textContent(),{timeout:15000}).not.toBe('00:00.000');
  const frames=await page.evaluate(()=>new Promise(resolve=>{let n=0,start=performance.now();function next(now){n++;if(now-start>=1500)resolve({frames:n,elapsed:now-start});else requestAnimationFrame(next)}requestAnimationFrame(next)}));
  console.log('MEASURED software/browser frames:',frames.frames,'over',Math.round(frames.elapsed),'ms (not real mobile hardware)');expect(frames.frames).toBeGreaterThan(1);expect(errors).toEqual([]);
});
