import {test,expect} from '@playwright/test';
import ExcelJS from 'exceljs';

for(const width of [390,1440])test('manage a named menu '+width,async({page})=>{
  await openSettings(page,width);
  const sets=[];
  await page.route('**/api/admin/page-studio/navigation**',route=>{
    const req=route.request();
    if(req.method()==='GET')return route.fulfill({json:{presets:sets}});
    if(req.url().endsWith('/publish'))sets[0].publishedSnapshot={...sets[0]};
    else sets[0]={...req.postDataJSON(),id:'saved'};
    return route.fulfill({json:{preset:sets[0]}});
  });
  await page.locator('[data-tab="production-navigation"]').first().evaluate(el=>el.click());
  const root=page.locator('#menuManager');
  await expect(root.locator('[data-key=name]')).toHaveValue('Main Navigation');
  await root.locator('.mm-jumps').screenshot({path:'test-results/menu-jumps-'+width+'.png'});
  await root.locator('[data-jump="mmLocations"]').click();
  await expect(root.locator('#mmLocations')).toBeFocused();
  await root.locator('[data-jump="mmDevice"]').click();
  await expect(root.locator('#mmDevice')).toBeFocused();
  await root.locator('[data-key=name]').fill('Client links');
  await root.locator('[data-action=child]').first().click();
  await root.locator('[data-key=label]').nth(1).fill('More work');
  await root.locator('[data-key=url]').nth(1).fill('/work.html');
  await root.locator('[data-jump="mmSearch"]').click();
  await expect(root.locator('#mmSearch')).toBeFocused();
  await root.locator('#mmSearch').fill('more work');
  await expect(root.locator('.mm-row:visible')).toHaveCount(2);
  await root.locator('#mmSearch').scrollIntoViewIfNeeded();
  await page.screenshot({path:'test-results/menu-filter-'+width+'.png'});
  await root.locator('#mmSearch').clear();
  await root.locator('[data-key=loc-HOME]').check();
  await root.locator('[data-action=save]').first().click();
  await expect(root.locator('#mmStatus')).toHaveText('Draft saved');
  expect(sets[0].styles.locations).toEqual(['DEFAULT','HOME']);
  expect(sets[0].items[0].children[0].label).toBe('More work');
  await expect(root.locator('#mmPreview .ms-toggle')).toBeVisible();
  await page.screenshot({path:'test-results/menu-manager-'+width+'.png'});
  expect(await root.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
  page.on('dialog',d=>d.accept());
  await root.locator('[data-action=publish]').first().click();
  await expect(root.locator('#mmStatus')).toHaveText('Published');
  await root.locator('[data-action=copy]').click();
  await expect(root.locator('[data-key=name]')).toHaveValue('Client links copy');
  await expect(root.locator('[data-key=loc-HOME]')).not.toBeChecked();
});

for(const width of [390,1440])test('batch templates and editable journey '+width,async({page},info)=>{
  await openSettings(page,width);
  await page.locator('[data-tab="imports"]').first().evaluate(el=>el.click());
  const imports=page.locator('#importsTab');
  await expect(imports).toBeVisible();
  for(const kind of ['projects','content']){
    const link=imports.locator('a[download][href$="'+kind+'.xlsx"]');
    const [download]=await Promise.all([page.waitForEvent('download'),link.click()]);
    const book=new ExcelJS.Workbook();
    await book.xlsx.readFile(await download.path());
    const sheet=book.worksheets[0];
    expect(sheet.name).toBe(kind);
    expect(sheet.getRow(1).values.slice(1)).toEqual((kind==='projects'
      ? 'title slug category service type client year role description coverImage challenge approach process results deliverables tools featured sliderEnabled sliderTransition sortOrder seoTitle seoDescription liveUrl'
      : 'title slug type category excerpt body coverImage tags author seoTitle seoDescription featured sortOrder').split(' '));
    expect(sheet.rowCount).toBe(2);
    expect(sheet.getCell('A2').value).toContain('replace this');
  }
  await imports.locator('#projectSheet').scrollIntoViewIfNeeded();
  await page.screenshot({path:info.outputPath('imports.png')});
  const gap=await imports.locator('#projectSheet').evaluate(el=>el.parentElement.nextElementSibling.getBoundingClientRect().top-el.getBoundingClientRect().bottom);
  expect(gap).toBeGreaterThan(10);
  await page.locator('[data-tab="homepage"]').first().evaluate(el=>el.click());
  const root=page.locator('#homepageSections');
  const expected=await page.evaluate(()=>HomeStructure.sections.map(([key])=>key));
  expect(expected).toEqual(expect.arrayContaining(['featured_case','before_after','journal','faq']));
  await expect(root.locator('[data-home-drag]')).toHaveCount(expected.length);
  const actions=root.locator('.homepage-section-actions').first();
  await actions.scrollIntoViewIfNeeded();
  await page.screenshot({path:info.outputPath('controls.png')});
  expect(await actions.evaluate(el=>new Set([...el.querySelectorAll('label, button')].map(x=>x.offsetHeight)).size)).toBe(1);
  await root.locator('[data-home-section="selected_work"] select').selectOption('4');
  const faq=root.locator('[data-home-section="faq"]');
  await faq.locator('summary').click();
  await faq.locator('textarea').first().fill('Edited answer');
  await page.screenshot({path:info.outputPath('questions.png')});
  await faq.locator('[data-home-up]').click();
  let saved;
  await page.route('**/api/admin/maintenance/homepage',route=>{
    saved=route.request().postDataJSON();return route.fulfill({json:saved});
  });
  await page.locator('#saveHomepage').click();
  await expect.poll(()=>saved?.sections.length).toBe(expected.length);
  expect(saved.sections.map(row=>row.key).sort()).toEqual([...expected].sort());
  const rows=saved.sections;
  expect(rows.find(row=>row.key==='selected_work').config.limit).toBe(4);
  expect(rows.find(row=>row.key==='faq').config.items[0].answer).toBe('Edited answer');
  expect(rows.findIndex(row=>row.key==='faq')).toBeLessThan(rows.findIndex(row=>row.key==='journal'));
});

test('global typography reaches public content',async({page})=>{
  await page.route('**/api/**',route=>route.fulfill({json:{
    settings:{themeConfig:{headingFont:'EDITORIAL_SERIF',bodyFont:'SYSTEM'}},projects:[],brands:[],testimonials:[]
  }}));
  await page.goto('/',{waitUntil:'domcontentloaded'});
  await expect(page.locator('html')).toHaveAttribute('data-theme-tokens','ready');
  await expect(page.locator('main h1').first()).toHaveCSS('font-family',/Georgia/);
  await expect(page.locator('#work h2').first()).toHaveCSS('font-family',/Georgia/);
  await expect(page.locator('body')).toHaveCSS('font-family',/system-ui/);
});

const settings={skillsConfig:[
  {id:'tool-1',kind:'TOOL',name:'Photoshop',category:'Creative / Design',visible:true,featured:true,sortOrder:1},
  {id:'core-1',kind:'CORE',name:'Visual hierarchy',category:'Creative / Design',visible:true,featured:true,sortOrder:2}
]};

for(const width of [390,1440])test('journal order feedback '+width,async({page},info)=>{
  const posts=['one','two','three'].map(id=>({id,title:'Entry '+id,status:'DRAFT',type:'BLOG',slug:id}));
  await openSettings(page,width,settings,posts);
  const writes=[];
  await page.route('**/admin/content/reorder',route=>{
    writes.push(route.request().postDataJSON().contentIds);
    return route.fulfill({json:{}});
  });
  await page.locator('[data-tab="content"]').first().evaluate(el=>el.click());
  const first=page.locator('#contentList [data-content-id=one]');
  await first.locator('[data-content-move=down]').click();
  await expect(first).toHaveClass(/is-reordered/);
  await page.screenshot({path:info.outputPath('journal.png')});
  await expect.poll(()=>writes).toEqual([['two','one','three']]);
  await expect(first).not.toHaveClass(/is-reordered/);
  const last=page.locator('#contentList [data-content-id=three]');
  await last.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
  await first.locator('[data-content-drag]').dragTo(last,{targetPosition:{x:15,y:(await last.boundingBox()).height-8}});
  await expect.poll(()=>writes[1]).toEqual(['two','three','one']);
});

async function openSettings(page,width=1280,initial=settings,content=[]){
  await page.setViewportSize({width,height:900});
  await page.route('**/api/**',route=>{
    const path=new URL(route.request().url()).pathname;
    let json={};
    if(path.endsWith('/auth/me'))json={user:{id:'admin',role:'ADMIN'}};
    else if(path.endsWith('/admin/maintenance/status'))json={database:true,storage:'configured',counts:{projects:1,content:1,media:1}};
    else if(path.endsWith('/admin/maintenance/settings'))json={settings:initial};
    else if(path.endsWith('/admin/maintenance/testimonials'))json={testimonials:[{id:'t1',client:'Jane Doe',company:'Example Co',role:'Director',quote:'A clear and considered collaboration.',photo:null,published:true,featured:true,sortOrder:1}]};
    else if(path.endsWith('/admin/maintenance/activity'))json={activity:[]};
    else if(path.endsWith('/admin/maintenance/inquiries'))json={inquiries:[]};
    else if(path.endsWith('/admin/maintenance/reviews'))json={reviews:[]};
    else if(path.endsWith('/admin/projects'))json={projects:[]};
    else if(path.endsWith('/admin/content'))json={content};
    else if(path.endsWith('/admin/brands'))json={brands:[]};
    else if(path.endsWith('/admin/site-settings'))json={settings:{}};
    else if(path.endsWith('/public/projects'))json={projects:[{id:'example',title:'Example slide',slug:'example',featured:true,sliderEnabled:true,coverImage:'/admin-cover-placeholder.svg'}]};
    else if(path.endsWith('/public/settings'))json={settings:{sliderConfig:{}}};
    return route.fulfill({json});
  });
  await page.goto('/admin.html#admin-maintenance',{waitUntil:'domcontentloaded'});
  await page.locator('[data-tab="maintenance"]').first().evaluate(el=>el.click());

}

for(const width of [1800,1440,1280,640,390,320])test(`maintenance status words fit at ${width}`,async({page},info)=>{
  await openSettings(page,width);
  const storage=page.locator('#systemStatus > div').nth(1);
  await expect(storage.locator('strong')).toHaveText('CONFIGURED');
  await expect(storage.locator('strong')).toBeVisible();
  await page.evaluate(()=>document.fonts.ready);
  const fit=await storage.evaluate(tile=>{
    const range=document.createRange();
    range.selectNodeContents(tile.querySelector('strong'));
    const rect=range.getBoundingClientRect(),bounds=tile.getBoundingClientRect();
    return {lines:range.getClientRects().length,inset:Math.min(rect.left-bounds.left,bounds.right-rect.right)};
  });
  expect(fit.lines).toBe(1);
  expect(fit.inset).toBeGreaterThanOrEqual(10);
  await page.locator('#systemStatus').screenshot({path:info.outputPath('maintenance-status.png'),animations:'disabled'});
});

for(const width of [1280,390])test(`skills, slider and testimonials ${width}`,async({page})=>{
  await openSettings(page,width);
  await page.locator('[data-maintenance-tab="skills"]').click();
  await expect(page.locator('#skillLibraryFilters')).toBeVisible();
  await expect(page.locator('.skill-admin-item')).toHaveCount(1);
  await expect(page.locator('.skill-admin-item')).toContainText('Photoshop');
  await expect(page.locator('[data-skill-filter="CORE"] span')).toHaveText('1');
  await page.locator('[data-skill-filter="CORE"]').click();
  await expect(page.locator('.skill-admin-item')).toHaveCount(1);
  await expect(page.locator('.skill-admin-item')).toContainText('Visual hierarchy');
  if(process.env.EDITOR_SCREENSHOTS)await page.locator('#skillsList').screenshot({path:process.env.EDITOR_SCREENSHOTS+'/skills-row'+width+'.png'});
  await page.locator('.js-skill-edit').click();
  await expect(page.locator('#skillKind')).toHaveValue('CORE');
  await expect(page.locator('#skillName')).toBeFocused();

  await page.locator('[data-maintenance-tab="testimonials"]').click();
  await expect(page.locator('.testimonial-admin-card')).toHaveCount(1);
  await page.locator('.js-test-preview').click();
  await expect(page.locator('#testimonialPreviewDialog')).toBeVisible();
  await expect(page.locator('#testimonialPreviewDialog')).toContainText('A clear and considered collaboration.');
  if(process.env.EDITOR_SCREENSHOTS)await page.screenshot({path:process.env.EDITOR_SCREENSHOTS+'/testimonial'+width+'.png'});
  await page.locator('.testimonial-preview-close').click();

  await page.locator('[data-maintenance-tab="slider"]').click();
  await expect(page.locator('#sliderAdminPreview iframe')).toHaveAttribute('src',/slider-preview=1/);
  await page.locator('#sliderAdminPreview iframe').scrollIntoViewIfNeeded();
  const preview=page.frameLocator('#sliderAdminPreview iframe');
  await expect(preview.locator('#featuredSlider')).toContainText('Example slide');
  await expect(preview.locator('.hero')).toBeHidden();
  if(process.env.EDITOR_SCREENSHOTS)await page.screenshot({path:`${process.env.EDITOR_SCREENSHOTS}/editors-${width}.png`,fullPage:true});
});

test('public slider preview isolates the component',async({page})=>{
  await page.route('**/api/**',route=>route.fulfill({json:{}}));
  await page.goto('/?slider-preview=1#special',{waitUntil:'domcontentloaded'});
  await expect(page.locator('body')).toHaveClass(/slider-preview-only/);
  await expect(page.locator('#special')).toBeVisible();
  await expect(page.locator('.hero')).toBeHidden();
  await expect(page.locator('.header')).toBeHidden();
});

test('editing a public default keeps sibling skills and existing tools',async({page})=>{
  await openSettings(page,1280,{skillsConfig:[settings.skillsConfig[0]]});
  await page.locator('[data-maintenance-tab="skills"]').click();
  await page.locator('[data-skill-filter="CORE"]').click();
  await expect(page.locator('.skill-admin-item')).toHaveCount(8);
  await page.locator('.js-skill-edit').first().click();
  await page.locator('#skillName').fill('Updated skill');
  const request=page.waitForRequest(r=>r.method()==='PATCH'&&r.url().endsWith('/maintenance/settings'),{timeout:5000});
  await page.locator('#skillsForm').evaluate(form=>form.requestSubmit());
  const items=(await request).postDataJSON().skillsConfig;
  expect(items).toHaveLength(9);
  expect(items.find(x=>x.id==='tool-1').name).toBe('Photoshop');
  expect(items.find(x=>x.id==='visual-hierarchy').name).toBe('Updated skill');
});

for(const width of [390,1440])test('floating hero controls '+width,async({page})=>{
  let saved;
  await openSettings(page,width,{heroConfig:{printLabel:'From the studio',spotlightLabel:'Preserve me'}});
  await page.route('**/api/admin/maintenance/site-config',route=>{
    saved=route.request().postDataJSON();
    return route.fulfill({json:{settings:saved}});
  });
  await page.locator('[data-tab="homepage"]').first().evaluate(el=>el.click());
  const controls=page.locator('#heroPrintSettings');
  await expect(controls).toBeVisible();
  await expect(controls.getByLabel('Card label')).toHaveValue('From the studio');
  await controls.getByLabel('Card label').fill('Design shelf');
  await controls.getByLabel('First project').selectOption('example');
  await expect(controls.locator('[data-print-preview]')).toContainText('Example slide');
  await controls.locator('select[data-hero-field="printCount"]').selectOption('1');
  await controls.getByLabel('Movement').selectOption('STILL');
  await expect(controls.getByLabel('Second project')).toBeDisabled();
  await controls.getByLabel('Show on mobile').uncheck();
  const editor=controls.locator('[data-print-editor="0"]');
  await editor.locator('summary').click();
  await editor.getByLabel('Custom image').fill('javascript:invalid');
  expect(await editor.getByLabel('Custom image').evaluate(el=>el.validity.valid)).toBe(false);
  await editor.getByLabel('Custom image').fill('/admin-cover-placeholder.svg');
  await editor.getByLabel('Corner icon').selectOption('STAR');
  await editor.locator('[data-key="rotation"]').press('ArrowRight');
  await expect(controls.locator('.print-symbol')).toHaveText('✦');
  await expect(controls.locator('[data-print-editor="1"]')).toBeHidden();
  await controls.screenshot({path:'test-results/hero-controls-'+width+'.png'});
  await page.locator('#siteConfigForm').evaluate(el=>el.requestSubmit());
  await expect.poll(()=>saved?.heroConfig?.printCards?.[0]).toMatchObject({image:'/admin-cover-placeholder.svg',icon:'STAR',rotation:-7});
  await expect.poll(()=>saved?.heroConfig).toMatchObject({printLabel:'Design shelf',printFirst:'example',printCount:'1',printMotion:'STILL',showMobilePrints:false,spotlightLabel:'Preserve me'});
});

for(const width of [390,1440])test('workspace finder and media references '+width,async({page},info)=>{
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await openSettings(page,width);
  await page.route('**/api/admin/media?*',route=>route.fulfill({json:{media:[[{}],[],null].map((usage,i)=>({
    id:String(i),usage,originalName:'asset'+i,url:'/admin-cover-placeholder.svg',size:100,mimeType:'image/png'
  }))}}));
  await page.keyboard.press('Control+k');
  const field=page.getByRole('combobox',{name:'Search workspace'});
  await expect(field).toBeVisible();
  await field.press('ArrowDown');
  await expect(field).toHaveAttribute('aria-activedescendant','cmsMatch1');
  await page.screenshot({path:info.outputPath('finder.png'),animations:'disabled'});
  await field.fill('media');
  await field.press('Enter');
  await expect(page.locator('.media-card')).toHaveCount(3);
  await page.locator('[data-quick-preview]').first().click();
  await expect(page.locator('#mediaQuickPreview')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#mediaQuickPreview')).toBeHidden();
  await page.screenshot({path:info.outputPath('media-integrated.png')});
  const missing=page.locator('.media-card').last();
  await missing.locator('.media-thumb img').evaluate(img=>{
    img.loading='eager';
    img.src='/missing-cms-image.png';
  });
  await expect(missing.locator('[data-quick-preview]')).toBeDisabled();
  await expect(missing.locator('.media-thumb')).toHaveCSS('background-image',/media-placeholder\.svg/);
  await missing.locator('.media-thumb').screenshot({path:info.outputPath('missing-media.png')});
  await page.locator('#mediaSelectAll').click();
  await expect(page.locator('#mediaStats')).toContainText('3 SELECTED');
  await page.locator('#mediaUsage').selectOption('used');
  await expect(page.locator('.media-card')).toHaveCount(1);
  await expect(page.locator('#mediaStats')).toContainText('0 SELECTED');
  await page.locator('#mediaUsage').selectOption('none');
  await expect(page.locator('.media-card')).toHaveText(/asset1/);
  await expect(page.locator('.media-check')).not.toBeChecked();
  await page.locator('#mediaUsage').selectOption('');
  await expect(page.locator('.media-card').last()).toHaveText(/asset2.*USAGE UNKNOWN/);
  await page.keyboard.press('Control+k');
  await field.press('Escape');
  await expect(field).toBeHidden();
  expect(errors).toEqual([]);
});

for(const width of [390,1440])test('finder opens a project, guards unsaved work and restores only its session draft '+width,async({page},info)=>{
  await openSettings(page,width);
  await page.route('**/api/admin/projects',r=>r.fulfill({json:{projects:['Amber','Teal'].map(title=>({id:title,title,status:'DRAFT',slug:title.toLowerCase(),gallery:[],blocks:[]}))}}));
  async function find(title){
    await page.keyboard.press('Control+k');
    const field=page.locator('#cmsFinder input');
    await field.fill(title);
    await field.press('Enter');
  }
  await find('projects');
  await expect(page.locator('.project-select')).toHaveCount(2);
  await page.locator('#selectAllProjects').check();
  await page.getByRole('button',{name:'Clear selection (2)'}).click();
  await expect(page.locator('.project-select:checked')).toHaveCount(0);
  await find('Amber');
  await expect(page.locator('#title')).toHaveValue('Amber');
  await page.locator('#title').fill('Edited locally');
  page.once('dialog',d=>d.dismiss());
  await find('Teal');
  await expect(page.locator('#title')).toHaveValue('Edited locally');
  page.once('dialog',d=>d.accept());
  await find('Teal');
  await expect(page.locator('#title')).toHaveValue('Teal');
  await expect(page.locator('#projectForm [data-draft-restore]')).toBeHidden();
  await find('Amber');
  const banner=page.locator('#projectForm .admin-draft-recovery');
  await expect(banner).toBeVisible();
  expect(await banner.evaluate(el=>el.getBoundingClientRect().right<=window.innerWidth)).toBe(true);
  await banner.screenshot({path:info.outputPath('draft.png'),animations:'disabled'});
  await page.locator('#projectForm [data-draft-restore]').click();
  await expect(page.locator('#title')).toHaveValue('Edited locally');
});

test('workspace search respects writer navigation',async({page})=>{
  await openSettings(page);
  await page.route('**/api/auth/me',route=>route.fulfill({json:{user:{id:'writer',role:'WRITER'}}}));
  await page.goto('/admin.html?writer#admin-dashboard');
  await expect(page.locator('body')).toHaveAttribute('data-cms-role','WRITER');
  await page.locator('.dash-actions .cms-find').click();
  await expect(page.locator('#cmsMatches')).toContainText(/PROJECTS/i);
  await expect(page.locator('#cmsMatches')).not.toContainText(/media library|site settings|analytics|inquiries/i);
});

for(const width of [390,1440])test('media pages reset selection and search across the library '+width,async({page},info)=>{
  await openSettings(page,width);
  const assets=Array.from({length:41},(_,i)=>({id:String(i),usage:i===40?[{kind:'PROJECT COVER'}]:[],originalName:'photo-'+i,url:'/admin-cover-placeholder.svg',size:10,mimeType:'image/png'}));
  await page.route('**/api/admin/media?*',route=>{
    const params=new URL(route.request().url()).searchParams;
    const filtered=params.get('usage')==='used'?assets.slice(40):assets;
    const current=Number(params.get('page'));
    return route.fulfill({json:{media:filtered.slice((current-1)*40,current*40),page:current,pages:Math.ceil(filtered.length/40),total:filtered.length}});
  });
  await page.keyboard.press('Control+k');
  await page.locator('#cmsFinder input').fill('media');
  await page.locator('#cmsFinder input').press('Enter');
  await expect(page.locator('.media-card')).toHaveCount(40);
  await page.locator('#mediaSelectAll').click();
  await expect(page.locator('#mediaStats')).toContainText('40 SELECTED');
  await page.locator('#mediaNext').click();
  await expect(page.locator('#mediaPageLabel')).toContainText('Page 2 of 2');
  await expect(page.locator('#mediaNext')).toBeDisabled();
  await expect(page.locator('#mediaStats')).toContainText('0 SELECTED');
  await expect(page.locator('.media-card')).toHaveText(/photo-40/);
  await page.locator('#mediaPager').screenshot({path:info.outputPath('pager.png')});
  await page.locator('#mediaUsage').selectOption('used');
  await expect(page.locator('#mediaPager')).toBeHidden();
  await expect(page.locator('.media-card')).toHaveText(/photo-40/);
});

test('media search collapses a typing burst and reuses the recent quota read',async({page})=>{
  await openSettings(page);
  const queries=[];
  let quota=0;
  await page.route('**/api/admin/media/quota',r=>{quota++;return r.fulfill({json:{used:0,quota:100}})});
  await page.route('**/api/admin/media?*',r=>{
    const query=new URL(r.request().url()).searchParams.get('q');
    queries.push(query);
    return r.fulfill({json:{media:[{id:'a',originalName:query||'Initial',url:'/admin-cover-placeholder.svg',usage:[],size:100,mimeType:'image/png'}]}});
  });
  await page.evaluate(()=>window.openAdminMediaLibrary(''));
  await expect(page.locator('.media-card')).toContainText('Initial');
  await page.locator('#mediaSearch').evaluate(el=>{
    for(const value of ['l','lo','log','logo']){
      el.value=value;
      el.dispatchEvent(new Event('input',{bubbles:true}));
    }
  });
  await expect(page.locator('.media-card')).toContainText('logo');
  expect(queries).toEqual(['','logo']);
  expect(quota).toBe(1);
});

for(const width of [390,1440])test('bulk media notice reflects server decisions about referenced files '+width,async({page},info)=>{
  await openSettings(page,width);
  const media=['one','two'].map(id=>({id,originalName:id,url:'/admin-cover-placeholder.svg',usage:[],size:10,mimeType:'image/svg+xml'}));
  await page.route('**/api/admin/media?*',r=>r.fulfill({json:{media}}));
  await page.route('**/api/admin/media/bulk-delete',r=>r.fulfill({json:{deleted:1,blocked:[{id:'two'}],permanent:false}}));
  await page.evaluate(()=>window.openAdminMediaLibrary(''));
  await page.locator('#mediaSelectAll').click();
  page.once('dialog',d=>d.accept());
  await page.locator('#mediaBulkDelete').click();
  await expect(page.locator('#toast')).toContainText('Moved to Trash: 1. Kept in use: 1.');
  await expect(page.locator('#toast')).toHaveCSS('opacity','1');
  await page.locator('#toast').screenshot({path:info.outputPath('notice.png')});
});

for(const width of [390,1440])test('editor tools and conversion breakdown '+width,async({page})=>{
  await openSettings(page,width);
  await expect(page.locator('[data-cms-ai]')).toHaveCount(2);
  await expect(page.locator('#clientPortalLink')).toHaveAttribute('href','/client-portal-admin.html');
  await page.evaluate(()=>{
    const row={label:'/work/<img>',sessions:4,starts:2,converted:1};
    window.dispatchEvent(new CustomEvent('cms:conversions',{detail:{sources:[{...row,label:'SEARCH'}],landings:[row]}}));
    document.querySelector('#maintenanceTab').prepend(document.querySelector('#sessionResults'));
  });
  const section=page.locator('#sessionResults');
  await expect(section).toBeVisible();
  await expect(section).toContainText('25.0%');
  await expect(section.locator('img')).toHaveCount(0);
  expect(await section.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
  await section.screenshot({path:'test-results/insights-'+width+'.png'});
});

for(const width of [390,820,1440])test('project block toggle spacing and state '+width,async({page})=>{
  await openSettings(page,width);
  await page.route('**/api/admin/projects',r=>r.fulfill({json:{projects:[{
    id:'one',title:'Sample work',slug:'sample',status:'DRAFT',gallery:[],
    projectBlocks:[{id:'sample-block',type:'TEXT',enabled:true,data:{}}]
  }]}}));
  await page.locator('[data-tab="projects"]').first().evaluate(el=>el.click());
  await page.locator('#projectList .js-edit').first().click({timeout:7000});
  const block=page.locator('#projectBlocksEditor .project-block-editor').first();
  const toggle=block.getByRole('checkbox',{name:'Enable block 1'});
  const state=block.locator('[data-block-state]');
  await expect(toggle).toBeChecked();
  await expect(state).toHaveText('ON');
  await toggle.scrollIntoViewIfNeeded();
  const a=await toggle.boundingBox(),b=await state.boundingBox();
  expect(b.x-a.x-a.width).toBeGreaterThanOrEqual(8);
  expect(Math.abs(b.y+b.height/2-a.y-a.height/2)).toBeLessThan(2);
  await block.locator('.item-actions').screenshot({path:'test-results/block-actions-'+width+'.png'});
  await state.click();
  await expect(toggle).not.toBeChecked();
  await expect(state).toHaveText('OFF');
  await expect(block.locator('[data-block-status]')).toHaveText('DISABLED');
  await toggle.press('Space');
  await expect(block.locator('[data-block-status]')).toHaveText('ENABLED');
});

for(const width of [390,1440])test('CV hover preserves navigation position '+width,async({page})=>{
  await page.setViewportSize({width,height:900});
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.route('**/api/**',r=>r.fulfill({json:{projects:[],content:[],brands:[],testimonials:[],settings:{aboutConfig:{cvUrl:'/cv.pdf'}}}}));
  await page.goto('/');
  const mobile=width===390;
  if(mobile)await page.locator('.menu-toggle').first().click();
  const link=page.locator((mobile?'.mobile-menu':'.desktop-nav')+' .nav-cv');
  await expect(link).toBeVisible();
  await link.scrollIntoViewIfNeeded();
  await link.evaluate(async el=>{await document.fonts.ready;await Promise.allSettled(el.getAnimations().map(a=>a.finished))});
  const before=await link.boundingBox();
  await link.hover();
  await expect(link).toHaveCSS('transform','none');
  await link.screenshot({path:'test-results/cv-hover-'+width+'.png',animations:'disabled'});
  const after=await link.boundingBox();
  expect(Math.abs(before.y-after.y)).toBeLessThan(1);
  await expect(link).toHaveAttribute('href','/api/public/cv');
});

for(const width of [390,820,1440])test('existing menu sources '+width,async({page},info)=>{
  const navigationConfig=[{label:'Journal',url:'blog.html',desktop:false,newTab:true,children:[{label:'Guides',url:'/guides'}]},{label:'Services',url:'/#services',style:'CTA'}];
  await openSettings(page,width,{...settings,navigationConfig,featureFlags:{productionNavigation:width===820}});
  const presets=[{name:'Studio',id:'other',items:[],styles:{locations:['DEFAULT']},usage:{locations:[]},publishedSnapshot:{name:'Studio'}},
    {name:'Work draft',id:'work',items:[],styles:{locations:['WORK']},usage:{locations:['WORK']},publishedSnapshot:{name:'Portfolio'}}];
  const writes=[];
  await page.route('**/api/admin/page-studio/navigation**',route=>{
    if(route.request().method()!=='GET')writes.push(route.request().method());
    return route.fulfill({json:{presets}});
  });
  await page.route('**/api/public/studio',route=>route.fulfill({json:{services:[{serviceId:'amazon-commerce',title:'Commerce'}]}}));
  await page.locator('#maintenanceSite [data-open-menus]').evaluate(el=>el.click());
  const root=page.locator('#menuManager');
  await expect(root.locator('[data-key=name]')).toHaveValue('Main Navigation');
  await expect(root.locator('[data-key=label]').first()).toHaveValue(width===820?'Journal':'HOME');
  await expect(root.locator('[data-key=loc-DEFAULT]')).toBeChecked();
  await root.locator('#mmLocation').scrollIntoViewIfNeeded();
  await page.screenshot({path:info.outputPath('existing.png')});
  expect(await root.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
  await root.locator('#mmLocation').selectOption('WORK');
  await root.locator('[data-action=open]').click();
  await expect(root.locator('#mmSet')).toHaveValue('work');
  await root.locator('[data-action=prior]').click();
  await expect(root.locator('[data-key=url]').first()).toHaveValue('/blog.html');
  await expect(root.locator('[data-key=tablet]').first()).not.toBeChecked();
  await expect(root.locator('[data-key=newTab]').first()).toBeChecked();
  await expect(root.locator('[data-key=label]').nth(1)).toHaveValue('Guides');
  await expect(root.locator('[data-key=style]').nth(2)).toHaveValue('CTA');
  await root.locator('[data-action=shortcuts]').click();
  await expect(root.locator('[data-key=url]').nth(4)).toHaveValue('/services/amazon-ecommerce');
  expect(writes).toEqual([]);
});

for(const width of [390,820,1440])test('discovery hosting and migration centers '+width,async({page})=>{
  await openSettings(page,width);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/api/admin/seo/discovery**',async route=>{
    const body=route.request().postDataJSON();
    return route.fulfill({json:body?{text:body.excluded.length?'Removed':'Preview'}:{config:{featured:[],excluded:[]},entries:[{path:'/work/x',title:'One project',group:'Projects'}],issues:[],profile:['Design'],robots:'User-agent: *',text:'Initial'}});
  });
  await page.route('**/api/admin/operations/hosting',route=>route.fulfill({json:{host:'Local preview',usage:{usage:{cpu:{limit:4,used:3.25}}},dbMs:9,metrics:{cpuSeconds:2,hits:7,bots:1,routes:[]},checks:{Database:true},media:[],workflow:'https://github.com/DeveloperMahmud/mahmud_portfolio/actions',canDispatch:true,frequency:"daily",active:2,bundled:2,trashed:1,unresolved:[{filename:"example.png",trash:true}]}}));
  const activate=async selector=>page.locator(selector).first().evaluate(b=>b.click());
  await activate('[data-tab="seo"]');
  await activate('[data-seo-section="ai"]');
  const root=page.locator('#geoCenter');
  await expect(root).toBeVisible();
  await root.locator('summary').filter({hasText:'Manage individual'}).click();
  await root.locator('[data-path]').selectOption('omit');
  await root.locator('[data-center-action="preview"]').click();
  await expect(root.locator('[data-preview-index]')).toHaveText('Removed');
  await root.locator('[data-center-action="save"]').click();
  await expect(root.locator('[role=status]')).toContainText('Saved');
  await capture(root,'discovery');
  await activate('[data-tab="operations"]');
  await activate('[data-ops-pane="hosting"]');
  await expect(page.locator('#hostingCenter')).toContainText('81.3%');
  await capture(page.locator('#hostingCenter'),'hosting');
  await activate('[data-ops-pane="migration"]');
  await expect(page.locator('#migrationCenter')).toContainText('Download checklist');
  await expect(page.locator('#migrationCenter')).toContainText('Active local files found: 2 of 2');
  await expect(page.locator('#migrationCenter')).toContainText('1 missing originals in Trash');
  const plan=page.locator('#migrationCenter .recovery-plan');
  await page.route('**/operations/hosting/schedule',route=>route.fulfill({json:{frequency:route.request().postDataJSON().frequency}}));
  await page.route('**/operations/hosting/package',route=>route.fulfill({json:{queued:true}}));
  await plan.locator('select').selectOption('weekly');
  await plan.locator('input').fill('fixture-only');
  await plan.getByText('Save frequency').click();
  await expect(plan.locator('[role=status]')).toContainText('weekly');
  await expect(plan.locator('input')).toHaveValue('');
  await plan.screenshot({path:'test-results/plan-'+width+'.png'});
  await plan.locator('input').fill('fixture-only');
  await plan.getByText('Back up now').click();
  await expect(plan.locator('[role=status]')).toContainText('Request accepted');
  await capture(page.locator('#migrationCenter'),'migration');
  expect(errors).toEqual([]);
  async function capture(panel,name){
    await expect(panel).toBeVisible();
    expect(await panel.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(2);
    await panel.screenshot({path:'test-results/'+name+'-'+width+'.png'});
  }
});

for(const width of [390,1440])test('encrypted recovery notes '+width,async({page},info)=>{
  const {pathToFileURL}=await import('node:url');
  const {readFile}=await import('node:fs/promises');
  const key='Example-only-123456789',note='Private message for test only';
  await page.setViewportSize({width,height:860});
  const traffic=[];
  page.on('request',r=>{if(!r.isNavigationRequest())traffic.push(r.url())});
  await page.goto('/recovery-notes.html');
  const tap=id=>page.locator('#'+id).click({timeout:3000});
  const file=async(id,name)=>{
    const wait=page.waitForEvent('download',{timeout:5000});
    await tap(id);
    const path=info.outputPath(name);
    await (await wait).saveAs(path);
    return path;
  };
  const reader=await file('reader','reader.html');
  await tap('create');await tap('generate');
  const phrase=await page.locator('#phrase').inputValue();
  expect(phrase).toHaveLength(48);
  await page.fill('#notes',note);
  await page.fill('#newKey',key);await page.fill('#repeat','incorrect');
  await tap('save');await expect(page.locator('#status')).toContainText('confirm');
  await page.fill('#repeat',key);await tap('save');
  await expect(page.locator('#status')).toContainText('Saved in this browser');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.screenshot({path:'test-results/vault-'+width+'.png',fullPage:true});
  const encrypted=await file('export','notes.json');
  for(const data of [await readFile(encrypted,'utf8'),await page.evaluate(()=>JSON.stringify(localStorage))]){
    for(const v of [key,note,phrase])expect(data).not.toContain(v);
  }
  await tap('lock');await expect(page.locator('#phrase')).toHaveValue('');
  await page.reload();
  await page.fill('#master','wrong');await tap('open');
  await expect(page.locator('#status')).toContainText('Could not');
  await page.fill('#master',key);await tap('open');await expect(page.locator('#notes')).toHaveValue(note);
  await page.goto(pathToFileURL(reader).href);
  await page.context().setOffline(true);
  const raw=JSON.parse(await readFile(encrypted,'utf8'));
  raw.data=(raw.data[0]==='Q'?'A':'Q')+raw.data.slice(1);
  await page.setInputFiles('#source',{name:'altered.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(raw))});
  await page.fill('#master',key);await tap('open');
  await expect(page.locator('#status')).toContainText('Could not');
  await page.setInputFiles('#source',encrypted);await page.fill('#master',key);await tap('open');
  await expect(page.locator('#phrase')).toHaveValue(phrase);
  await expect(page.locator('#notes')).toHaveValue(note);
  expect(traffic.filter(url=>!url.startsWith('blob:'))).toEqual([]);
});
