import {test,expect} from '@playwright/test';
import {readFile} from 'node:fs/promises';
test('admin monitor, weekly CSV, search status and bounded audit',async({page},info)=>{
  let calls=0;
  const bad=[],errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const sample={serverMs:20,generatedAt:'2026-12-28T08:00:00Z',active:{visitors:7,sessions:8,windowMinutes:5,recentPaths:[]},database:{online:true,responseMs:4},media:{assets:12,bytes:1048576,provider:'vercel-blob'},weekly:{current:{visitors:12,transferSamples:1,transferBytes:2400},previous:{visitors:8},comparison:{visitors:{change:50}}}};
  await page.route('**/api/**',r=>{
    const path=new URL(r.request().url()).pathname;
    if(path.endsWith('/monitoring')){calls++;return r.fulfill({json:sample})}
    if(path.endsWith('/search-console'))return r.fulfill({json:{configured:false,message:'Search Console is not connected.'}});
    return r.fulfill({status:401,json:{}});
  });
  await page.goto('/admin.html',{waitUntil:'domcontentloaded'});
  await expect(page.locator('#siteMonitor')).toHaveCount(1);
  expect(calls).toBe(0);
  await page.evaluate(()=>{
    document.querySelector('#loginPanel').classList.add('hidden');
    document.querySelector('#cms').classList.remove('hidden');
    document.querySelector('#dashboardTab').classList.add('hidden');
    document.querySelector('#analyticsTab').classList.remove('hidden');
    document.body.dataset.cmsRole='ADMIN';
  });
  const panel=page.locator('#siteMonitor');
  await expect(panel.locator('article').first()).toContainText('7');
  await panel.getByText('Pause live').click();
  await panel.locator('summary').filter({hasText:'Weekly report'}).click();
  await expect(panel.locator('tbody tr').first()).toContainText('+50%');
  await panel.scrollIntoViewIfNeeded();
  await panel.screenshot({path:info.outputPath('monitor.png')});
  expect(await panel.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
  const pending=page.waitForEvent('download');
  await panel.locator('[data-export]').click();
  expect(await readFile(await (await pending).path(),'utf8')).toContain('Visitors,12,8,50');
  await panel.locator('summary').filter({hasText:'Google Search'}).click();
  await panel.locator('[data-query]').click();
  await expect(panel.locator('[data-google]')).toContainText('not connected');
  await page.route('**/*',r=>{
    const url=new URL(r.request().url());
    if(['/admin.html','/portal','/api/private'].includes(url.pathname)||url.hostname==='danger.invalid')bad.push(url.pathname);
    if(url.pathname==='/broken.jpg')return r.fulfill({status:404});
    return r.fulfill({contentType:'text/html',body:'<a href="/admin.html">Admin</a><a href="/portal">Portal</a><a href="/api/private">API</a><img src="/broken.jpg"><img src="https://danger.invalid/image.jpg">'});
  });
  await panel.locator('summary').filter({hasText:'Link & image'}).click();
  await panel.getByText('RUN AUDIT').click();
  await expect(panel).toContainText('HTTP 404');
  expect(bad).toEqual([]);
  expect(errors).toEqual([]);
});

test('services images resolve before CMS code runs',async({browser,baseURL},info)=>{
  const context=await browser.newContext({javaScriptEnabled:false,viewport:info.project.use.viewport});
  try{
    const page=await context.newPage();
    const response=page.waitForResponse(r=>r.url().endsWith('/assets/media-placeholder.svg'));
    await page.goto(baseURL+'/services.html');
    expect((await response).ok()).toBeTruthy();
    await expect(page.locator('img[id^="services"][src="/assets/media-placeholder.svg"]')).toHaveCount(4);
    await page.screenshot({path:info.outputPath('services.png')});
  }finally{await context.close()}
});
