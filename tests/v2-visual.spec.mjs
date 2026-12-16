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

test('short menus clear the header and keep the final link reachable',async({page})=>{
  await page.route('**/api/public/settings',route=>route.fulfill({json:{settings:{aboutConfig:{cvUrl:'/cv'}}}}));
  await page.goto('/creative-lab.html',{waitUntil:'domcontentloaded'});
  for(const [width,height] of [[510,480],[667,320],[390,844]]){
    await page.setViewportSize({width,height});
    const toggle=page.locator('.menu-toggle').first();
    await toggle.click();
    const links=page.locator('.mobile-menu nav a');
    await expect(links.first()).toBeVisible();
    await expect.poll(async()=>(await links.first().boundingBox()).y).toBeGreaterThanOrEqual(
      await page.locator('.header').evaluate(el=>el.getBoundingClientRect().bottom)
    );
    await links.first().click({trial:true});
    await links.last().click({trial:true});
    await toggle.click();
  }
});

test('selected directions reflow into three, two and one columns',async({page})=>{
  await page.route('**/api/public/**',route=>route.fulfill({json:{settings:{},projects:[],testimonials:[],content:[],brands:[]}}));
  await page.route('**/api/public/homepage',route=>route.fulfill({json:{sections:[{key:'hero'},{key:'editorial_modules',enabled:true},{key:'contact'}]}}));
  await page.goto('/',{waitUntil:'domcontentloaded'});
  const cards=page.locator('.editorial-card-grid .editorial-card');
  await expect(cards).toHaveCount(3);
  for(const [width,rows] of [[962,1],[760,2],[390,3]]){
    await page.setViewportSize({width,height:560});
    expect(await cards.evaluateAll(nodes=>new Set(nodes.map(n=>n.offsetTop)).size)).toBe(rows);
    expect(await cards.evaluateAll(nodes=>nodes.every(n=>n.scrollWidth<=n.clientWidth && n.offsetHeight<400))).toBe(true);
  }
});
