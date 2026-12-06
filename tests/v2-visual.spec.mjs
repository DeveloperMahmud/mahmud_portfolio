import {expect,test} from '@playwright/test';

for(const route of ['/','/hire.html','/studio.html','/creative-lab.html','/creative-tool.html','/widget-qa.html']){
  test(`${route} loads without horizontal overflow`,async({page})=>{
    const errors=[];page.on('pageerror',error=>errors.push(error.message));
    await page.goto(route,{waitUntil:'domcontentloaded'});
    await expect(page.locator('body')).toBeVisible();
    const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(2);
    expect(errors).toEqual([]);
  });
}

test('Creative Lab waits for the configured menu before showing navigation',async({page})=>{
  let release;
  const pending = new Promise(resolve=>{ release=resolve; });
  await page.route('**/api/public/settings',async route=>{
    await pending;
    await route.fulfill({json:{settings:{
      featureFlags:{productionNavigation:true},
      navigationConfig:[{label:'Configured work',url:'/work'}]
    }}});
  });
  try {
    await page.goto('/creative-lab.html',{waitUntil:'domcontentloaded'});
    await expect(page.locator('.header')).toBeAttached();
    await expect(page.locator('.header')).toBeHidden();
  } finally {
    release();
  }
  await expect(page.locator('.header')).toBeVisible();
  await expect(page.locator('.desktop-nav')).toContainText('Configured work');
  await expect(page.locator('.mobile-menu nav')).toContainText('Configured work');
});
