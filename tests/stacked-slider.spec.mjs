import {test,expect} from '@playwright/test';

const projects=[
  {id:'p1',title:'Project One',sliderDescription:'Identity and packaging for a coffee brand.',slug:'project-one',category:'Branding',status:'PUBLISHED',visibility:'PUBLIC',coverImage:'/admin-cover-placeholder.svg'},
  {id:'p2',title:'Project Two',deliverables:['Storefront design','Product imagery'],slug:'project-two',category:'Commerce',status:'PUBLISHED',visibility:'PUBLIC',coverImage:'/admin-cover-placeholder.svg'},
  {id:'p3',title:'Project Three',slug:'project-three',category:'Campaign',status:'PUBLISHED',visibility:'PUBLIC',coverImage:'/admin-cover-placeholder.svg'},
  {id:'p4',title:'Project Four',slug:'project-four',category:'Motion',status:'PUBLISHED',visibility:'PUBLIC',coverImage:'/admin-cover-placeholder.svg'}
];

const modules=[
  {id:'stack-one',enabled:true,eyebrow:'FIRST COLLECTION',headline:'First project view.',description:'First independent slider.',ctaLabel:'VIEW PROJECTS',ctaUrl:'/work.html',projectIds:['p1','p2','p3'],autoplay:false,loop:true,showDots:true,interval:6,transition:'STACK',order:0},
  {id:'stack-two',enabled:true,eyebrow:'SECOND COLLECTION',headline:'Second project view.',description:'Second independent slider.',ctaLabel:'VIEW PROJECTS',ctaUrl:'/work.html',projectIds:['p4','p3','p2'],autoplay:false,loop:false,showDots:true,interval:6,transition:'SLIDE',order:1}
];

async function routePublic(page){
  await page.route('**/api/**',route=>{
    const path=new URL(route.request().url()).pathname;
    if(path.endsWith('/public/settings'))return route.fulfill({json:{settings:{sliderConfig:{stackedModules:modules}}}});
    if(path.endsWith('/public/projects'))return route.fulfill({json:{projects}});
    return route.fulfill({json:{}});
  });
}

for(const width of [1280,390])test(`independent stacked sliders remain responsive at ${width}px`,async({page})=>{
  await page.setViewportSize({width,height:850});
  await routePublic(page);
  await page.goto('/',{waitUntil:'domcontentloaded'});
  const sliders=page.locator('.stack-slider-section');
  await expect(sliders).toHaveCount(2);
  await expect(sliders.first().locator('[data-offset="0"] .stack-slide-caption')).toHaveText('Identity and packaging for a coffee brand.');
  await expect(sliders.nth(0).locator('.stack-slider-count')).toHaveText('01 / 03');
  await expect(sliders.nth(1).locator('.stack-slider-count')).toHaveText('01 / 03');
  await sliders.nth(0).locator('[data-stack-next]').click();
  await expect(sliders.nth(0).locator('.stack-slider-count')).toHaveText('02 / 03');
  await expect(sliders.nth(1).locator('.stack-slider-count')).toHaveText('01 / 03');
  await expect(sliders.nth(0).locator('.stack-slider-dots button').nth(1)).toHaveAttribute('aria-selected','true');
  const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
  await expect(sliders.first().locator('[data-offset="0"] .stack-slide-caption')).toHaveText('Storefront design, Product imagery');
  if(process.env.STACKED_SLIDER_SCREENSHOTS)await sliders.first().screenshot({path:`${process.env.STACKED_SLIDER_SCREENSHOTS}/stacked-slider-${width}.png`});
});

test('CMS keeps sibling slider settings while saving independent modules',async({page})=>{
  const initial={sliderConfig:{particleConfig:{style:'NEURAL'},stackedModules:modules}};
  await page.route('**/api/**',route=>{
    const path=new URL(route.request().url()).pathname;
    if(path.endsWith('/auth/me'))return route.fulfill({json:{user:{id:'admin',role:'ADMIN'}}});
    if(path.endsWith('/public/settings'))return route.fulfill({json:{settings:initial}});
    if(path.endsWith('/public/projects'))return route.fulfill({json:{projects}});
    if(path.endsWith('/admin/maintenance/settings')){
      if(route.request().method()==='PATCH')Object.assign(initial.sliderConfig,route.request().postDataJSON()?.sliderConfig||{});
      return route.fulfill({json:{settings:initial}});
    }
    if(path.endsWith('/admin/projects'))return route.fulfill({json:{projects}});
    if(path.endsWith('/admin/maintenance/status'))return route.fulfill({json:{database:true,storage:'configured',counts:{projects:4,content:0,media:0}}});
    if(path.includes('/admin/maintenance/'))return route.fulfill({json:{testimonials:[],activity:[],inquiries:[],reviews:[]}});
    return route.fulfill({json:{projects:[],content:[],brands:[],settings:{}}});
  });
  await page.goto('/');
  await page.locator('[data-stack-slider="stack-two"] [data-edit-slider]').click();
  await expect(page.locator('.stack-module-editor[open]')).toHaveAttribute('data-id','stack-two');
  await page.locator('.stack-module-editor').first().locator('summary').click();
  await expect(page.locator('.stack-module-editor')).toHaveCount(2);
  await page.locator('.stack-module-editor').first().locator('[data-field="ctaUrl"]').fill('/\\external.example');
  await page.locator('.stack-slider-admin [data-save]').click();
  await expect(page.locator('.stack-slider-admin-message')).toContainText('same-site path');
  await page.locator('.stack-module-editor').first().locator('[data-field="ctaUrl"]').fill('/work.html');
  await page.locator('.stack-module-editor').first().locator('[data-field="headline"]').fill('Updated first project view.');
  await page.locator('.stack-module-editor').first().locator('[data-project][value="p2"]').locator('..').locator('[data-project-down]').click();
  const saved=page.waitForRequest(request=>request.method()==='PATCH'&&request.url().endsWith('/admin/maintenance/settings')&&Boolean(request.postDataJSON()?.sliderConfig?.stackedModules));
  await page.locator('.stack-slider-admin [data-save]').click();
  const payload=(await saved).postDataJSON();
  expect(payload.sliderConfig.particleConfig).toEqual({style:'NEURAL'});
  expect(payload.sliderConfig.stackedModules).toHaveLength(2);
  expect(payload.sliderConfig.stackedModules[0].headline).toBe('Updated first project view.');
  expect(payload.sliderConfig.stackedModules[0].projectIds).toEqual(['p1','p3','p2']);
  expect(payload.sliderConfig.stackedModules[1].headline).toBe('Second project view.');
  await page.locator('#sliderHeadlineGlobal').evaluate(element=>{element.value='Updated main slider';element.dispatchEvent(new Event('input',{bubbles:true}))});
  const mainSave=page.waitForRequest(request=>request.method()==='PATCH'&&request.url().endsWith('/admin/maintenance/settings')&&request.postDataJSON()?.sliderConfig?.headline==='Updated main slider');
  await page.locator('#sliderSettingsForm').evaluate(form=>form.requestSubmit());
  const mainPayload=(await mainSave).postDataJSON();
  expect(mainPayload.sliderConfig.stackedModules[0].projectIds).toEqual(['p1','p3','p2']);
});

test('unconfigured slider uses existing project images',async({page})=>{
  await page.route('**/api/**',route=>route.fulfill({json:route.request().url().includes('/public/projects')?{projects}:{settings:{sliderConfig:{}}}}));
  await page.goto('/');
  await expect(page.locator('.stack-slide-card')).toHaveCount(4);
  await expect(page.locator('.stack-slide-card').first()).toContainText('Project One');
});

test('CMS project picker searches thumbnails and previews device animation',async({page})=>{
  const initial={sliderConfig:{stackedModules:modules}};
  await page.route('**/api/**',route=>{
    const path=new URL(route.request().url()).pathname;
    if(path.endsWith('/auth/me'))return route.fulfill({json:{user:{id:'admin',role:'ADMIN'}}});
    if(path.endsWith('/admin/maintenance/settings'))return route.fulfill({json:{settings:initial}});
    if(path.endsWith('/admin/projects'))return route.fulfill({json:{projects}});
    if(path.endsWith('/admin/maintenance/status'))return route.fulfill({json:{database:true,storage:'configured',counts:{projects:4,content:0,media:0}}});
    if(path.includes('/admin/maintenance/'))return route.fulfill({json:{testimonials:[],activity:[],inquiries:[],reviews:[]}});
    return route.fulfill({json:{}});
  });
  await page.goto('/admin.html#admin-maintenance',{waitUntil:'domcontentloaded'});
  await page.locator('[data-tab="maintenance"]').first().evaluate(element=>element.click());
  await page.locator('[data-maintenance-tab="slider"]').click();
  const editor=page.locator('.stack-module-editor').first();
  await expect(editor.locator('.stack-project-thumb img')).toHaveCount(4);
  await editor.locator('[data-project-search]').fill('Campaign');
  await expect(editor.locator('.stack-project-option:visible')).toHaveCount(1);
  await expect(editor.locator('.stack-project-option:visible')).toContainText('Project Three');
  await editor.locator('[data-field="headline"]').fill('Unsaved draft headline');
  await editor.locator('[data-field="transition"]').selectOption('FADE');
  await expect(editor.locator('.stack-module-preview .stack-slider-section')).toHaveAttribute('data-transition','FADE');
  await expect(editor.locator('.stack-module-preview .stack-slider-copy h2')).toHaveText('Unsaved draft headline');
  await expect(editor.locator('.stack-module-preview .stack-slide-card')).toHaveCount(3);
  await editor.locator('[data-preview-device="mobile"]').click();
  await expect(editor.locator('.stack-module-preview')).toHaveClass(/preview-mobile/);
  await expect(editor.locator('[data-preview-device="mobile"]')).toHaveAttribute('aria-pressed','true');
  await expect(editor.locator('[data-preview-count]')).toHaveText('01 / 03');
  await editor.locator('[data-preview-next]').click();
  await expect(editor.locator('[data-preview-count]')).toHaveText('02 / 03');
  for(const width of [390,820,1440]){
    await page.setViewportSize({width,height:844});
    for(const device of ['desktop','tablet','mobile']){
      await editor.locator(`[data-preview-device="${device}"]`).click();
      const preview=editor.locator('.stack-module-preview');
      await expect(preview).toHaveClass(new RegExp('preview-'+device));
      await expect.poll(()=>preview.evaluate(el=>{
        const box=el.getBoundingClientRect();
        const buttons=[...el.querySelectorAll('.stack-slider-controls button')];
        return buttons.length===2 && buttons.every(button=>{
          const rect=button.getBoundingClientRect();
          return rect.width>0 && rect.left>=box.left && rect.right<=box.right &&
            rect.top>=box.top && rect.bottom<=box.bottom && rect.right<=innerWidth;
        });
      })).toBe(true);
      if(device==='desktop')await preview.screenshot({path:`test-results/slider-editor-${width}.png`});
    }
  }
});

test('slider editor waits for a verified login session',async({page})=>{
  let signedIn=false;
  await page.route('**/api/**',route=>{
    const path=new URL(route.request().url()).pathname;
    if(path.endsWith('/auth/login')){signedIn=true;return route.fulfill({json:{ok:true}})}
    if(path.endsWith('/auth/me'))return signedIn?route.fulfill({json:{user:{id:'admin',role:'ADMIN'}}}):route.fulfill({status:401,json:{error:'Unauthorized'}});
    if(path.endsWith('/admin/maintenance/settings'))return route.fulfill({json:{settings:{sliderConfig:{stackedModules:modules}}}});
    if(path.endsWith('/admin/projects'))return route.fulfill({json:{projects}});
    if(path.endsWith('/admin/maintenance/status'))return route.fulfill({json:{database:true,storage:'configured',counts:{projects:4,content:0,media:0}}});
    if(path.startsWith('/api/admin/'))return route.fulfill({json:{projects:[],content:[],brands:[],settings:{},testimonials:[],activity:[],inquiries:[],reviews:[]}});
    return route.fulfill({json:{}});
  });
  await page.goto('/admin.html#admin-maintenance',{waitUntil:'domcontentloaded'});
  await expect(page.locator('.stack-slider-admin')).toHaveCount(0);
  await page.locator('#loginEmail').fill('admin@example.com');
  await page.locator('#loginPassword').fill('password123');
  await page.locator('#loginForm button[type="submit"]').click();
  await expect(page.locator('.stack-slider-admin')).toHaveCount(1);
  await expect(page.locator('.stack-project-option')).toHaveCount(8);
});
