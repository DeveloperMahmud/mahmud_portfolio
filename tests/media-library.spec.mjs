import {test,expect} from '@playwright/test';
for(const width of [390,820,1440])test('media delivery and replacement review '+width,async({page},info)=>{
  const items=[{id:'first',originalName:'Cover image',url:'/missing-image.jpg',size:95000,mimeType:'image/jpeg',provider:'local',usage:[{kind:'Page Studio',label:'Work'}]},
    {id:'second',originalName:'Replacement cover',url:'/assets/media-placeholder.svg',mimeType:'image/svg+xml',provider:'edge',size:1690,usage:[]}];
  const writes=[];
  await page.setViewportSize({width,height:900});
  await page.route('**/api/**',async route=>{
    const req=route.request(),path=new URL(req.url()).pathname;
    let json={};
    if(path.endsWith('/auth/me'))json={user:{id:'qa',role:'ADMIN'}};
    if(path.endsWith('/media/folders'))json={folders:[{name:'Covers',count:2}]};
    if(path.endsWith('/media/bulk-folder')){writes.push(req.postDataJSON());json={updated:2}}
    if(path.endsWith('/admin/media'))json={media:items,page:1,pages:1,total:2};
    if(path.endsWith('/first/impact'))json={media:items[0],impactToken:'a'.repeat(64),replaceAllowed:true,usages:[{type:'Page Studio',label:'Work',fields:['blocks','publishedSnapshot']},{type:'Client review',fields:['publicUrl'],locked:true}]};
    if(path.endsWith('/first/replace')){writes.push(req.postDataJSON());json={replacedReferences:[{}]}}
    return route.fulfill({json});
  });
  await page.route('**/missing-image.jpg',route=>route.fulfill({status:404}));
  await page.route('**/assets/media-placeholder.svg',route=>route.fulfill({status:200,contentType:'image/svg+xml',headers:{'x-vercel-cache':'HIT'},body:'<svg xmlns="http://www.w3.org/2000/svg"/>'}));
  await page.goto('/admin.html#admin-media',{waitUntil:'domcontentloaded'});
  await page.locator('[data-tab=media]').first().evaluate(el=>el.click());
  await expect(page.locator('.media-card')).toHaveCount(2);
  await page.locator('#mlDelivery').click();
  await page.locator('#mlRun').click();
  await expect(page.locator('.ml-status')).toContainText('2 / 2 checked · 1 missing');
  await expect(page.locator('.ml-results')).toContainText('Cache HIT');
  await page.screenshot({path:info.outputPath('delivery.png')});
  await page.locator('.ml-window select').selectOption('Missing');
  await page.locator('[data-review=first]').click();
  await page.locator('#mlReplace').click();
  await expect(page.locator('.ml-impact')).toContainText('Protected');
  await expect(page.locator('#mlApply')).toBeDisabled();
  await page.locator('.ml-grid button').first().click();
  expect(writes).toHaveLength(0);
  expect(await page.locator('.ml-window').evaluate(d=>d.scrollWidth-d.clientWidth)).toBeLessThanOrEqual(1);
  await page.screenshot({path:info.outputPath('replace.png')});
  page.once('dialog',d=>d.accept());
  await page.locator('#mlApply').click();
  await expect(page.locator('.ml-window')).toHaveCount(0);
  expect(writes).toEqual([{impactToken:'a'.repeat(64),replacementMediaId:'second',confirmation:'REPLACE ASSET EVERYWHERE'}]);
  await page.locator('#mediaSelectAll').click();
  await page.locator('#mlFolders').click();
  await page.locator('#mlFilter').selectOption('Covers');
  await page.locator('#mlMove').click();
  await expect(page.locator('.ml-window')).toHaveCount(0);
  expect(writes[1]).toEqual({ids:['first','second'],folder:'Covers'});
  await page.locator('#mlFolders').click();
  await page.locator('#mlFilter').selectOption('Covers');
  const request=page.waitForRequest(req=>new URL(req.url()).searchParams.get('folder')==='Covers');
  await page.locator('#mlFilterApply').click();
  await request;
});
