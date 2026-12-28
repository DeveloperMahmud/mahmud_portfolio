import {expect,test} from '@playwright/test';

const types=['NAVIGATION','HERO','IMAGE','FEATURE_CARDS','PROCESS_TIMELINE','STATS','FAQ','COLUMNS','TEXT'];

test('every preview family decorates safely and remains within its widget card',async({page},info)=>{
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.route('**/preview-fixture',route=>route.fulfill({contentType:'text/html',body:`<!doctype html><html><head><link rel="stylesheet" href="/page-studio.css"><link rel="stylesheet" href="/studio-widget-previews.css"></head><body><div id="widgetLibrary" class="widget-library">${types.map(type=>`<div class="widget-entry"><button class="widget-card" data-widget-type="${type}"><svg aria-hidden="true"></svg><span><small class="widget-kind">WIDGET</small><strong>${type}</strong><small>A focused preview.</small></span><span class="widget-drag-handle">DRAG</span></button></div>`).join('')}</div><script src="/studio-widget-previews.js"></script></body></html>`}));
  await page.goto('/preview-fixture');
  await expect(page.locator('.widget-thumb')).toHaveCount(types.length);
  await expect(page.locator('.widget-thumb[aria-hidden="true"]')).toHaveCount(types.length);
  await expect(page.locator('.widget-thumb a, .widget-thumb iframe, .widget-thumb img')).toHaveCount(0);
  expect(await page.locator('.widget-entry').evaluateAll(entries=>entries.every(entry=>entry.scrollWidth<=entry.clientWidth+1))).toBe(true);
  await page.screenshot({path:info.outputPath('widget-library-viewport.png')});
  await page.locator('#widgetLibrary').screenshot({path:info.outputPath('widget-library.png')});
  expect(errors).toEqual([]);
});

test('observer decorates filtered results and reduced motion removes the scan animation',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.route('**/preview-fixture',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><html><head><link rel="stylesheet" href="/page-studio.css"><link rel="stylesheet" href="/studio-widget-previews.css"></head><body><div id="widgetLibrary"></div><script src="/studio-widget-previews.js"></script></body></html>'}));
  await page.goto('/preview-fixture');
  await page.locator('#widgetLibrary').evaluate(root=>{root.innerHTML='<div class="widget-entry"><button class="widget-card" data-widget-type="GALLERY"><svg></svg><span><strong>Gallery</strong></span></button></div>'});
  await expect(page.locator('.widget-thumb-media')).toBeVisible();
  const animation=await page.locator('.widget-thumb').evaluate(node=>getComputedStyle(node,'::after').animationName);
  expect(animation).toBe('none');
});
