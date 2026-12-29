import {test,expect} from '@playwright/test';

const projects=[
  {slug:'identity-system',title:'Identity System',homepageTitle:'Northline Identity',client:'Northline',category:'Branding',service:'Identity',year:2025,sortOrder:1,featured:true,coverImage:'/assets/demo-brand.svg'},
  {slug:'storefront',title:'Home Storefront',client:'Fixture',category:'Amazon',service:'Storefront',year:2024,sortOrder:2,coverImage:'/assets/demo-store.svg'},
  {slug:'motion-film',title:'Launch Film',client:'Fixture',category:'Motion',service:'Product Film',year:2023,sortOrder:3,coverImage:'/assets/demo-motion.svg'}
];

async function fixture(page,baseURL){
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.origin!==baseURL)return route.abort();
    if(url.pathname==='/api/public/projects')return route.fulfill({json:{projects}});
    if(url.pathname==='/api/public/settings')return route.fulfill({json:{settings:{}}});
    if(url.pathname.startsWith('/api/'))return route.fulfill({status:401,json:{}});
    return route.continue();
  });
}

test('archive state is shareable and restores with browser history',async({page,baseURL})=>{
  await fixture(page,baseURL);
  await page.goto('/work.html?q=northline&category=Branding&sort=newest&view=compact#archiveResults');
  await expect(page.locator('.archive-card')).toHaveCount(1);
  await expect(page.locator('#archiveSearch')).toHaveValue('northline');
  await expect(page.locator('#archiveCategory')).toHaveValue('Branding');
  await expect(page.locator('#archiveMode')).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('.archive-featured')).toBeHidden();
  await page.locator('#archiveCategory').selectOption('');
  await expect(page).not.toHaveURL(/category=/);
  await page.goBack();
  await expect(page.locator('#archiveCategory')).toHaveValue('Branding');
  await expect(page.locator('#archiveSearch')).toHaveValue('northline');
  await expect(page.locator('.archive-card')).toHaveCount(1);
});

test('archive keyboard controls, empty state and mobile fit',async({page,baseURL},testInfo)=>{
  await fixture(page,baseURL);
  await page.goto('/work.html');
  await page.locator('#archiveSearch').fill('missing project');
  await page.waitForTimeout(150);
  await expect(page.getByText('No published projects match these filters.')).toBeVisible();
  await page.locator('#archiveSearch').press('Escape');
  await expect(page.locator('.archive-card')).toHaveCount(3);
  await page.locator('#archiveMode').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#archiveResults')).toHaveClass(/compact/);
  await expect(page.locator('#archiveMode')).toHaveAttribute('aria-pressed','true');
  const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
  await page.screenshot({path:testInfo.outputPath('work-archive.png'),fullPage:true,animations:'disabled'});
});

test('collection filters, select arrows and quote actions have room',async({page,baseURL},info)=>{
  await fixture(page,baseURL);
  await page.route('**/api/public/content',route=>route.fulfill({json:{
    content:projects.map(p=>({...p,type:'BLOG',excerpt:'Test entry',createdAt:'2026-01-01T00:00:00Z'}))
  }}));
  for (const [path,selector] of [['work','.archive-controls'],['blog','.journal-tools']]){
    await page.goto('/'+path+'.html');
    const toolbar=page.locator(selector);
    await expect(toolbar.locator('select').first()).toBeVisible();
    await expect(toolbar.locator(':scope > button').first()).toBeVisible();
    expect(await toolbar.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBeTruthy();
    for (const field of await toolbar.locator('select').all()){
      expect(await field.evaluate(el=>parseFloat(getComputedStyle(el).paddingRight))).toBeGreaterThanOrEqual(32);
    }
    await toolbar.screenshot({path:info.outputPath(path+'.png')});
    if(path==='work'){
      expect(await toolbar.evaluate(el=>parseFloat(getComputedStyle(el).paddingBottom))).toBeGreaterThanOrEqual(14);
      const actions=page.locator('.collection-next-step>div');
      await expect(actions.locator('a')).toHaveCount(2);
      await actions.screenshot({path:info.outputPath('quote.png')});
      for(const link of await actions.locator('a').all()){
        expect(await link.evaluate(el=>getComputedStyle(el).alignItems==='center'&&el.offsetHeight>=46&&el.scrollWidth<=el.clientWidth+1)).toBeTruthy();
      }
    }
  }
});
