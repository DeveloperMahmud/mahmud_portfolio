import {expect,test} from '@playwright/test';
import {readFile} from 'node:fs/promises';

const pageStudioSource=await readFile(new URL('../src/lib/page-studio.ts',import.meta.url),'utf8');
const homepageStudioSource=await readFile(new URL('../portfolio/homepage-studio.js',import.meta.url),'utf8');
const registeredWidgets=[...pageStudioSource.match(/PAGE_STUDIO_WIDGETS=\[([^\]]+)]/s)?.[1].matchAll(/'([A-Z_]+)'/g)||[]].map(match=>match[1]);
const homepageLibrary=[...homepageStudioSource.match(/const library=\[([\s\S]*?)\n];/)?.[1].matchAll(/\['([A-Z_]+)'/g)||[]].map(match=>match[1]);

const sizes={desktop:{width:1440,height:900},tablet:{width:820,height:980},mobile:{width:390,height:844}};
const baseStyle={theme:'DEFAULT',align:'LEFT',padding:'MEDIUM',marginTop:0,marginBottom:0,paddingX:0,paddingY:0,borderWidth:0,borderRadius:0,borderColor:'',backgroundColor:'',textColor:'',customClass:'',customCss:''};
const baseBlock=(type,index)=>({id:`fixture-${index}-${type.toLowerCase()}`,type,widgetVersion:1,enabled:true,data:{},style:{...baseStyle},responsive:{hideDesktop:false,hideTablet:false,hideMobile:false},motion:{enabled:false},children:[]});

function captureRuntimeFailures(page){
  const failures=[];
  page.on('pageerror',error=>failures.push(`pageerror: ${error.message}`));
  page.on('console',message=>{if(message.type()==='error'&&!/Failed to load resource|ERR_BLOCKED_BY_CLIENT/.test(message.text()))failures.push(`console: ${message.text()}`)});
  return failures;
}

async function expectNoPageOverflow(page,context='page'){
  const dimensions=await page.evaluate(()=>({viewport:innerWidth,document:document.documentElement.scrollWidth,body:document.body.scrollWidth}));
  expect(dimensions.document,`${context} document overflow: ${JSON.stringify(dimensions)}`).toBeLessThanOrEqual(dimensions.viewport+1);
  expect(dimensions.body,`${context} body overflow: ${JSON.stringify(dimensions)}`).toBeLessThanOrEqual(dimensions.viewport+1);
}

async function expectNoFrameOverflow(frame,context='frame'){
  const dimensions=await frame.locator('body').evaluate(body=>({viewport:document.documentElement.clientWidth,document:document.documentElement.scrollWidth,body:body.scrollWidth}));
  expect(dimensions.document,`${context} document overflow: ${JSON.stringify(dimensions)}`).toBeLessThanOrEqual(dimensions.viewport+1);
  expect(dimensions.body,`${context} body overflow: ${JSON.stringify(dimensions)}`).toBeLessThanOrEqual(dimensions.viewport+1);
}

const menuFixture={id:'named',name:'Project menu',items:[{id:'archive',label:'All work',url:'/work.html'}]};
function pageStudioBootstrap(){
  const updatedAt='2026-12-11T10:00:00.000Z';
  return {
    systemEnabled:true,schemaVersion:3,
    widgetRegistry:registeredWidgets.map(type=>({type,version:1,group:'AUDIT',label:type.replaceAll('_',' '),description:`${type} audit widget`})),
    config:{cmsEnabled:true,publicEnabled:false,customPathsEnabled:false,maxRevisions:25,maxBlocks:120,freeTierMode:true,maxUploadBytes:4_000_000,remoteCacheMinutes:30},
    permissions:{editContent:true,manageGlobalControls:true},
    pages:[{id:'audit-page',title:'All widget audit',slug:'all-widget-audit',path:'/pages/all-widget-audit',status:'DRAFT',visibility:'PUBLIC',templateKey:'blank',blocks:[],hideNavigation:false,seoTitle:'',seoDescription:'',ogImage:'',noIndex:true,noFollow:true,includeSitemap:false,scheduledAt:null,updatedAt,taxonomy:[]}],
    templates:[],reusableBlocks:[],taxonomy:[],navigationPresets:[menuFixture],embedSources:[],media:[],
    dynamic:{projects:[],content:[],brands:[],testimonials:[],creativeTools:{catalog:[],references:[]},settings:{menuSets:[menuFixture],siteName:'Studio audit',socialLinks:[]}},
    usage:{mediaAssets:0,mediaBytes:0,configuredMediaQuota:1_073_741_824},limits:{blobWritesOnPageSave:0,mediaCopiedOnDuplicate:false}
  };
}

function homepageStudioBootstrap(){
  const layout={version:1,blocks:[{id:'home-hero',type:'HOME_SECTION',widgetVersion:1,enabled:true,data:{sectionKey:'hero',label:'Hero'},children:[]}]};
  return {
    state:{live:false,draft:layout,published:null,updatedAt:null,publishedAt:null},permissions:{editContent:true},embedSources:[],
    resolvedSections:{hero:{source:'AUDIT FIXTURE',managerLabel:'OPEN',managerUrl:'#',fields:{eyebrow:'AUDIT',leadText:'I DESIGN',phrases:'RESPONSIVE SYSTEMS.',description:'A safe loopback fixture.',primaryLabel:'EXPLORE',primaryUrl:'#work',secondaryLabel:'CONTACT',secondaryUrl:'#contact',image:'/assets/home-hero-default.png'}}},
    projects:[{id:'project-1',title:'Responsive project',slug:'responsive-project',category:'Web / Digital',coverImage:'/assets/demo-web.svg',homepageImage:'/assets/demo-web.svg',projectSubtitle:'A representative published project.',resultMetrics:[]}],
    brands:[{id:'brand-1',name:'Audit brand',logoAsset:'/assets/demo-brand.svg',logoDark:'/assets/demo-brand.svg',url:'#',industry:'DIGITAL'}],
    settings:{menuSets:[menuFixture],siteName:'Studio audit',socialLinks:[{label:'LinkedIn',url:'https://www.linkedin.com/',visible:true}],aboutConfig:{},email:'hello@example.com',availability:'AVAILABLE',availabilityLabel:'AVAILABLE FOR SELECT PROJECTS'}
  };
}

test.describe('Page Studio production renderer',()=>{
  for(const [name,viewport] of Object.entries(sizes))test(`renders every registered widget without ${name} overflow`,async({page})=>{
    await page.setViewportSize(viewport);
    const failures=captureRuntimeFailures(page);
    await page.goto('/widget-qa.html',{waitUntil:'domcontentloaded'});
    await expect(page.locator('#qaStatus')).toContainText(`${registeredWidgets.length} widget types`);
    await expect(page.locator('#qaIndex span')).toHaveCount(registeredWidgets.length);
    const indexed=await page.locator('#qaIndex span').allTextContents();
    expect(indexed).toEqual(registeredWidgets);
    const rendered=await page.locator('#pageStudioRoot [data-widget]').evaluateAll(nodes=>[...new Set(nodes.map(node=>node.getAttribute('data-widget')))]);
    expect(rendered.sort()).toEqual([...registeredWidgets].sort());
    await expectNoPageOverflow(page,`widget QA ${name}`);
    expect(failures).toEqual([]);
  });

  test('keeps interactive widgets operable',async({page})=>{
    await page.setViewportSize(sizes.desktop);
    const failures=captureRuntimeFailures(page);
    await page.goto('/widget-qa.html',{waitUntil:'domcontentloaded'});
    await expect(page.locator('#qaStatus')).toContainText(`${registeredWidgets.length} widget types`);

    const category=page.locator('[data-project-filter] [data-filter]').nth(1);
    await category.click();
    await expect(category).toHaveClass(/active/);
    await expect(category).toHaveAttribute('aria-pressed','true');
    const hiddenProjects=await page.locator('[data-project-filter] [data-project-category][hidden]').count();
    expect(hiddenProjects).toBeGreaterThan(0);

    const explorer=page.locator('[data-project-explorer]').first();
    const secondTab=explorer.locator('[data-explorer-tab]').nth(1);
    await secondTab.click();
    await expect(secondTab).toHaveAttribute('aria-selected','true');
    await secondTab.press('ArrowRight');
    await expect(explorer.locator('[data-explorer-tab]').nth(2)).toHaveAttribute('aria-selected','true');
    const panelId=await explorer.locator('[data-explorer-tab]').nth(2).getAttribute('aria-controls');
    await expect(explorer.locator('[role="tabpanel"]:visible')).toHaveAttribute('id',panelId);

    const comparison=page.locator('[data-before-after]').first();
    await comparison.locator('input[type="range"]').fill('72');
    await expect(comparison.locator('[data-compare-value]')).toHaveText('72%');

    const carousel=page.locator('[data-ps-testimonials]').first();
    await carousel.locator('[data-ps-next]').click();
    await expect(carousel.locator('[data-ps-counter]')).toHaveText(/02 \/ 03/);
    await carousel.locator('[data-ps-pause]').click();
    await expect(carousel.locator('[data-ps-pause]')).toHaveAttribute('aria-pressed','true');
    await expect(carousel.locator('[data-ps-pause]')).toHaveAccessibleName(/Play/i);
    await carousel.press('ArrowLeft');
    await expect(carousel.locator('[data-ps-counter]')).toHaveText(/01 \/ 03/);
    await expect(carousel.locator('[aria-current="true"]')).toHaveCount(1);
    const feed=page.locator('[data-journal-slider]').first();
    const track=feed.locator('.ps-grid');
    await feed.getByRole('button',{name:'Pause'}).click();
    await expect(feed.getByRole('button',{name:'Play'})).toBeVisible();
    await feed.getByRole('button',{name:'Next articles'}).click();
    await expect.poll(()=>track.evaluate(node=>node.scrollLeft)).toBeGreaterThan(10);
    await expect(page.locator('[data-widget="SKILLS_TOOLS"] .ps-skill-card')).toHaveCount(2);
    await expect(page.locator('[data-widget="CORE_SKILLS"] .ps-skill-card')).toHaveCount(1);
    await expect(page.locator('[data-widget="SOFTWARE_TOOLS"] .ps-skill-card')).toHaveCount(1);
    await expect(page.locator('[data-contact-form] button')).toBeDisabled();

    const customCode=page.frameLocator('iframe[title="Custom HTML, CSS and JavaScript block"]');
    await expect(customCode.locator('#qa-code-status')).toHaveText('JavaScript executed successfully');
    expect(failures).toEqual([]);
  });
});

for(const [name,viewport] of Object.entries(sizes))test('site kits and CMS widgets at '+name,async({page},info)=>{
  await page.setViewportSize(viewport);
  const failures=captureRuntimeFailures(page),data=pageStudioBootstrap();
  data.dynamic.skills=[{name:'Identity',kind:'CORE',featured:true},{name:'Vector editor',kind:'TOOL',featured:false},{name:'Not public',visible:false}];
  data.dynamic.projects=Array.from({length:4},(_,index)=>({slug:'project-'+index,title:'Sample '+index,coverImage:'/assets/demo-motion.svg'}));
  data.dynamic.content=Array.from({length:6},(_,index)=>({slug:'article-'+index,title:'Article '+index,coverImage:'/assets/demo-sld.svg'}));
  await page.route('**/api/**',route=>route.fulfill({json:route.request().url().endsWith('/bootstrap')?data:{}}));
  await page.goto('/page-studio.html',{waitUntil:'domcontentloaded'});
  await expect(page.locator('#studioDisabled')).toBeHidden();
  await expect(page.locator('#widgetLibrary .widget-card')).toHaveCount(registeredWidgets.length);
  const frame=page.frameLocator('#studioCanvas'),blocks=frame.locator('#pageStudioRoot > [data-widget]');
  await page.locator('#openKits').click();
  const kits=page.locator('[data-kit]');
  await expect(kits).toHaveCount(9);
  expect(await page.locator('#kitDialog').evaluate(d=>d.scrollWidth<=d.clientWidth+1)).toBe(true);
  await page.screenshot({path:info.outputPath('kits.png')});
  const counts=[4,2,3,3,3,3,2,2,3];
  for(let i=0;i<counts.length;i++){
    if(i)await page.locator('#openKits').click();
    await kits.nth(i).click();
    await expect(blocks).toHaveCount(counts[i]);
    if(i===1)await expect(frame.locator('[data-layout="STACKED"] article:not([hidden]) .ps-deck-back')).toHaveCount(2);
    if(i===3){
      await expect(frame.locator('.ps-skill-card')).toHaveCount(2);
      await frame.locator('[data-widget="SKILLS_TOOLS"]').click();
      await page.locator('[data-block-data="mode"]').selectOption('CORE');
      await expect(frame.locator('.ps-skill-card')).toHaveCount(1);
      await expect(frame.locator('.ps-skill-card')).toContainText('Identity');
      await page.locator('#studioUndo').click();
      await expect(frame.locator('.ps-skill-card')).toHaveCount(2);
    }
    if(i===6)await expect(frame.locator('[data-journal-slider] .ps-card')).toHaveCount(6);
    await expectNoFrameOverflow(frame,name+' kit '+i);
    await page.locator('#studioUndo').click();
    await expect(blocks).toHaveCount(0);
  }
  expect(failures).toEqual([]);
});
for(const [name,viewport] of Object.entries(sizes))test('individual widget selection at '+name,async({page},info)=>{
  await page.setViewportSize(viewport);
  const errors=captureRuntimeFailures(page);
  await openPicker(page);
  await page.locator('#widgetGroup').selectOption('SITE_WIDGETS');
  const cards=page.locator('#widgetLibrary [data-widget-type]');
  await expect(cards).toHaveCount(15);
  await page.screenshot({path:info.outputPath('site-picker.png')});
  const frame=page.frameLocator('#studioCanvas');
  await page.locator('[data-widget-type="FLOATING_CARDS"]').click();
  await expect(frame.locator('#pageStudioRoot > [data-widget]')).toHaveCount(1);
  await expect(frame.locator('[data-widget="FLOATING_CARDS"] .ps-media')).toHaveCount(3);
  await expect(page.locator('[data-repeater-media]')).toHaveCount(3);
  await expect(page.locator('#inspectorForm h3').filter({hasText:'Advanced'})).toHaveCount(1);
  await page.locator('#studioUndo').click();
  await expect(frame.locator('#pageStudioRoot > [data-widget]')).toHaveCount(0);
  await page.goto('/widget-qa.html');
  const featured=page.locator('[data-widget="FEATURED_PROJECT_SLIDER"]');
  await expect(featured.locator('[data-explorer-tab]').first()).toBeVisible();
  await expect(page.locator('[data-widget="JOURNAL_CAROUSEL"] [data-journal-slider]')).toHaveCount(1);
  await page.locator('[data-widget="FLOATING_MOCKUP"]').screenshot({path:info.outputPath('mockup.png')});
  await expect(page.locator('[data-widget="ANIMATED_COUNTER"] [data-animated-counter]')).toHaveCount(2);
  expect(errors).toEqual([]);
});

test('individual form retries safely and individual motion respects preferences',async({page})=>{
  const requests=[];
  await page.route('**/api/**',route=>{
    if(route.request().url().endsWith('/api/public/inquiries')){
      requests.push(route.request().postDataJSON());
      if(requests.length===1)return route.fulfill({status:400,json:{error:'Check your details.'}});
    }
    return route.fulfill({json:{ok:true}});
  });
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/custom-page.html',{waitUntil:'domcontentloaded'});
  const blocks=['CONTACT_FORM','ANIMATED_COUNTER','TYPEWRITER_HEADING'].map(baseBlock);
  blocks[0].data={heading:'Test brief',text:'Demo'};
  blocks[1].data={items:[{value:'01',label:'Step'}]};
  blocks[2].data={heading:'Sample',text:'Design | Motion'};
  blocks[2].motion={enabled:true,effect:'RISE',duration:900,delay:100};
  await page.evaluate(blocks=>window.PageStudioRenderer.render({page:{blocks},editor:false}),blocks);
  await expect(page.locator('[data-typewriter-output]')).toHaveText('Design');
  await expect(page.locator('[data-motion-effect="RISE"]')).toHaveCSS('opacity','1');
  await expect(page.locator('[data-animated-counter] strong')).toHaveText('01');
  const form=page.locator('[data-contact-form]');
  await form.getByLabel('Your name').fill('Sample');
  await form.getByLabel('Email').fill('sample@example.com');
  await form.getByLabel('How can I help?').fill('Offline form test.');
  await form.getByRole('button').click();
  await expect(form.getByRole('status')).toHaveText('Check your details.');
  await expect(form.locator('textarea')).toHaveValue('Offline form test.');
  await form.getByRole('button').click();
  await expect(form.getByRole('status')).toContainText('received');
  await expect(form.locator('textarea')).toHaveValue('');
  expect(requests).toHaveLength(2);
  expect(requests[0]).toEqual(requests[1]);
});

async function openPicker(page,editable=true){
  const data=pageStudioBootstrap();
  data.permissions.editContent=editable;
  for(const item of data.widgetRegistry)item.group=['IMAGE','VIDEO','GALLERY'].includes(item.type)?'MEDIA':'CONTENT';
  await page.route('**/api/admin/page-studio/**',route=>route.fulfill({json:route.request().url().endsWith('/bootstrap')?data:{}}));
  await page.goto('/page-studio.html',{waitUntil:'domcontentloaded'});
  await expect(page.locator('#widgetLibrary .widget-card')).toHaveCount(registeredWidgets.length);
  await expect(page.locator('#studioDisabled')).toBeHidden();
}
async function dragCanvasWidget(page,type,zone){
  const card=page.locator('[data-widget-type="'+type+'"]');
  await card.scrollIntoViewIfNeeded();
  const from=await card.boundingBox(),to=await zone.boundingBox();
  expect(from).toBeTruthy();expect(to).toBeTruthy();
  await page.mouse.move(from.x+from.width/2,from.y+from.height/2);
  await page.mouse.down();
  await page.mouse.move(to.x+to.width/2,to.y+to.height/2,{steps:6});
  await expect(zone).toHaveClass(/is-over/);
  await page.mouse.up();
}
test('pointer drag inserts into the canvas and a nested section without duplicate clicks',async({page},info)=>{
  await page.setViewportSize(sizes.desktop);await openPicker(page);
  const frame=page.frameLocator('#studioCanvas');
  await dragCanvasWidget(page,'SECTION',frame.locator('[data-drop-parent="root"]').first());
  await page.screenshot({path:info.outputPath('desktop-canvas.png')});
  await expect(frame.locator('#pageStudioRoot > [data-widget="SECTION"]')).toHaveCount(1);
  const section=frame.locator('[data-widget="SECTION"]');
  await dragCanvasWidget(page,'TEXT',section.locator('[data-drop-parent]').first());
  await expect(section.locator('[data-widget="TEXT"]')).toHaveCount(1);
  await expect(frame.locator('[data-widget="TEXT"]')).toHaveCount(1);
  await page.locator('#studioUndo').click();
  await expect(section.locator('[data-widget="TEXT"]')).toHaveCount(0);
});
test('every registered widget can be dragged into the canvas',async({page})=>{
  test.setTimeout(240_000);
  await page.setViewportSize(sizes.desktop);await openPicker(page);
  const frame=page.frameLocator('#studioCanvas'),root=frame.locator('#pageStudioRoot');
  for(const type of registeredWidgets){
    await dragCanvasWidget(page,type,root.locator('[data-drop-parent="root"]').first());
    await expect(root.locator(':scope > [data-widget="'+type+'"]').first()).toBeAttached();
    await page.locator('#studioUndo').click();
    await expect(root.locator(':scope > [data-widget]')).toHaveCount(0);
  }
});
test('touch drag opens the canvas beside the mobile widget library',async({browser},info)=>{
  const context=await browser.newContext({viewport:sizes.mobile,hasTouch:true,isMobile:true});
  try{
    const page=await context.newPage();await openPicker(page);
    const handle=page.locator('[data-widget-type="SECTION"] .widget-drag-handle');
    await handle.scrollIntoViewIfNeeded();const from=await handle.boundingBox();
    const cdp=await context.newCDPSession(page);
    const touch=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y}]});
    const x=from.x+from.width/2,y=from.y+from.height/2;
    await touch('touchStart',x,y);await touch('touchMove',x+12,y);
    await expect(page.locator('body')).toHaveClass(/studio-widget-dragging/);
    const zone=page.frameLocator('#studioCanvas').locator('[data-drop-parent="root"]').first(),to=await zone.boundingBox();
    await touch('touchMove',to.x+to.width/2,to.y+to.height/2);
    await expect(zone).toHaveClass(/is-over/);await page.screenshot({path:info.outputPath('mobile-drag.png')});await touch('touchEnd');
    await expect(page.frameLocator('#studioCanvas').locator('[data-widget="SECTION"]')).toHaveCount(1);
  }finally{await context.close()}
});
test('CMS does not load workspace panels before a session is ready',async({page})=>{
  const early=[];
  await page.route('**/api/**',route=>{
    const path=new URL(route.request().url()).pathname;
    if(path.includes('/api/admin/'))early.push(path);
    return route.fulfill({status:path.endsWith('/auth/me')?401:200,json:{error:'Sign in required'}});
  });
  await page.goto('/admin.html',{waitUntil:'networkidle'});
  await expect(page.locator('#loginPanel')).toBeVisible();
  expect(early).toEqual([]);
});
test('maintenance status text fits its tile at narrow widths',async({page})=>{
  await page.goto('/admin.html');
  await page.setContent('<link rel="stylesheet" href="/admin-ui-polish.css"><div class="admin-page"><div id="cms"><div id="maintenanceOverview"><div class="status-grid"><div><strong>CONFIGURED</strong><span>Storage</span></div><div><strong>23</strong><span>Projects</span></div></div></div></div></div>');
  for(const width of [1440,820,390,320]){
    await page.setViewportSize({width,height:850});
    const fits=await page.locator('.status-grid strong').first().evaluate(el=>({text:el.scrollWidth,box:el.clientWidth}));
    expect(fits.text,'status label at '+width).toBeLessThanOrEqual(fits.box+1);
  }
});
test('page review links issues to the affected widget and blocks publish',async({page})=>{
  const data=pageStudioBootstrap();let saved=data.pages[0];
  await page.route('**/api/admin/page-studio/**',route=>{
    const request=route.request(),path=new URL(request.url()).pathname;
    if(path.endsWith('/bootstrap'))return route.fulfill({json:data});
    if(request.method()==='PATCH'){saved={...saved,...request.postDataJSON()};return route.fulfill({json:{page:saved}})}
    if(path.endsWith('/preflight'))return route.fulfill({json:{issues:[{code:'MISSING_TEXT',severity:'ERROR',message:'Enter the body text.',blockId:saved.blocks[0].id}]}});
    return route.fulfill({json:{}});
  });
  await page.setViewportSize(sizes.desktop);await page.goto('/page-studio.html');
  await page.locator('[data-widget-type="TEXT"]').click();
  await page.locator('#studioPublish').click();
  await expect(page.locator('#preflightDialog')).toBeVisible();
  await expect(page.locator('#publishReviewed')).toBeHidden();
  await page.locator('[data-issue="0"]').click();
  await expect(page.locator('#preflightDialog')).toBeHidden();
  await expect(page.locator('[data-block-data="text"]')).toBeVisible();
});
test('floating cards stay within their section during viewport changes',async({page},info)=>{
  await page.route('**/api/**',route=>route.fulfill({json:{}}));
  await page.goto('/custom-page.html');
  const block=baseBlock('FLOATING_CARDS',0);
  block.data={items:['demo-listing','demo-motion','demo-pack'].map(name=>({url:'/assets/'+name+'.svg',alt:name}))};
  await page.evaluate(block=>window.PageStudioRenderer.render({page:{blocks:[block],hideNavigation:true},editor:false}),block);
  for(const width of [1440,820,390,320,1440]){
    await page.setViewportSize({width,height:900});
    const stack=page.locator('.ps-floating-cards');
    await expect(stack).toBeVisible();
    const bounds=await stack.boundingBox();
    for(const card of await stack.locator('figure').all()){
      const box=await card.boundingBox();
      expect(box.x).toBeGreaterThanOrEqual(bounds.x-1);
      expect(box.x+box.width).toBeLessThanOrEqual(bounds.x+bounds.width+1);
    }
    await expectNoPageOverflow(page,'floating cards '+width);
    if([1440,390].includes(width))await stack.screenshot({path:info.outputPath('floating-'+width+'.png')});
  }
});
for(const [device,viewport] of Object.entries(sizes))test('widget picker filters, pins and inserts at '+device,async({page},info)=>{
  await page.setViewportSize(viewport);
  await openPicker(page);
  const search=page.locator('#widgetSearch'),library=page.locator('#widgetLibrary');
  await page.locator('#widgetGroup').selectOption('MEDIA');
  await expect(library.locator('.widget-card')).toHaveCount(3);
  await search.fill('photo image');
  await expect(library.locator('.widget-card')).toHaveCount(1);
  await library.locator('[data-pin="IMAGE"]').click();
  await page.locator('#widgetReset').click();
  await page.reload();
  await expect(library.locator('.widget-card')).toHaveCount(registeredWidgets.length);
  await page.locator('#widgetPinned').click();
  await expect(library.locator('.widget-card')).toHaveCount(1);
  await expect(library.locator('[data-pin="IMAGE"]')).toHaveAttribute('aria-pressed','true');
  await page.locator('#widgetReset').click();
  await search.fill('absent-widget');
  await expect(library.locator('.widget-empty')).toBeVisible();
  await search.press('Escape');
  await expectNoPageOverflow(page,'Page Studio widget picker '+device);
  await page.screenshot({path:info.outputPath('widget-picker.png')});
  await search.fill('hero');
  await search.press('Enter');
  await expect(library.locator('[data-widget-type="HERO"]')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(library.locator('[data-uses="HERO"]')).toHaveText('×1');
  await page.locator('#widgetPlacement').selectOption('before');
  await search.fill('heading');
  await library.locator('[data-widget-type="HEADING"]').click();
  const nodes=page.frameLocator('#studioCanvas').locator('#pageStudioRoot > [data-widget]');
  await expect(nodes.first()).toHaveAttribute('data-widget','HEADING');
  await expect(nodes.nth(1)).toHaveAttribute('data-widget','HERO');
  await page.locator('#studioUndo').click();
  await expect(nodes).toHaveCount(1);
  await expect(nodes.first()).toHaveAttribute('data-widget','HERO');
});
test('reader can filter without enabling widget insert or drag',async({page})=>{
  await openPicker(page,false);
  await page.locator('#widgetSearch').fill('menu');
  const card=page.locator('[data-widget-type="NAVIGATION"]');
  await expect(card).toBeDisabled();
  await expect(card).toHaveAttribute('draggable','false');
  await expect(page.locator('#studioSave')).toBeDisabled();
  await page.locator('#openKits').click();
  await expect(page.locator('[data-kit]:enabled')).toHaveCount(0);
});

test('Page Studio editor can add and preview every registered widget',async({page})=>{
  await page.setViewportSize(sizes.desktop);
  const failures=captureRuntimeFailures(page),bootstrap=pageStudioBootstrap();
  await page.route('**/api/admin/page-studio/**',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(route.request().url().endsWith('/bootstrap')?bootstrap:{})}));
  await page.goto('/page-studio.html',{waitUntil:'domcontentloaded'});
  await expect(page.locator('#widgetLibrary .widget-card')).toHaveCount(registeredWidgets.length);
  const exposed=await page.locator('#widgetLibrary .widget-card').evaluateAll(nodes=>nodes.map(node=>node.dataset.widgetType));
  expect(exposed).toEqual(registeredWidgets);

  for(const type of registeredWidgets){
    await page.locator(`#widgetLibrary [data-widget-type="${type}"]`).click();
    if(type==='NAVIGATION')await page.locator('[data-block-menu-set]').selectOption('named');
    await page.locator('#deselectBlock').click();
  }

  await page.locator('#toggleStudioNavigator').click();
  expect(await page.locator('#studioNavigatorList [data-navigate-block]').count()).toBeGreaterThanOrEqual(registeredWidgets.length);
  const frame=page.frameLocator('#studioCanvas');
  expect(await frame.locator('#pageStudioRoot [data-widget]').count()).toBeGreaterThanOrEqual(registeredWidgets.length);
  const previewed=await frame.locator('#pageStudioRoot [data-widget]').evaluateAll(nodes=>nodes.map(node=>node.getAttribute('data-widget')));
  expect([...new Set(previewed)].sort()).toEqual([...registeredWidgets].sort());

  await frame.locator('[data-widget="HERO"]').click();
  const heroHeading=page.locator('[data-block-data="heading"]');
  await expect(heroHeading).toBeVisible();
  await heroHeading.fill('Audited Studio heading');
  await expect(frame.locator('[data-widget="HERO"] h1')).toContainText('Audited Studio heading');

  await expect(frame.locator('[data-menu-widget] .ms-link')).toHaveText('All work');
  const orderBefore=await frame.locator('#pageStudioRoot > [data-widget]').evaluateAll(nodes=>nodes.map(node=>node.getAttribute('data-widget')));
  await page.locator('#moveBlockUp').click();
  const orderAfter=await frame.locator('#pageStudioRoot > [data-widget]').evaluateAll(nodes=>nodes.map(node=>node.getAttribute('data-widget')));
  expect(orderAfter.indexOf('HERO')).toBe(orderBefore.indexOf('HERO')-1);

  for(const device of ['tablet','mobile','desktop']){
    await page.locator(`[data-device="${device}"]`).click();
    await expect(page.locator('#canvasViewport')).toHaveAttribute('data-device',device);
    await expect(frame.locator('#pageStudioRoot')).toHaveAttribute('data-device',device);
    await expectNoFrameOverflow(frame,`Page Studio canvas ${device}`);
  }
  await expectNoPageOverflow(page,'Page Studio editor desktop');
  expect(failures).toEqual([]);
});

test('Homepage Studio keeps parents when dragged onto their own child',async({page})=>{
  const data=homepageStudioBootstrap();
  await page.route('**/api/**',route=>route.fulfill({json:data}));
  await page.goto('/homepage-studio.html',{waitUntil:'domcontentloaded'});
  const tree=page.locator('#structureTree');
  await page.locator('#homeInsertTarget').selectOption('in:home-hero');
  await page.locator('#blockLibrary [data-add="FAQ"]').click();
  const child=tree.locator('[data-depth="1"]');
  await expect(child).toHaveCount(1);
  await child.locator('.hs-card-copy').click();
  await expect(child).toHaveClass(/is-selected/);
  const hero=tree.locator('[data-block="home-hero"]');
  await hero.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
  const grip=hero.locator(':scope > .hs-card-head .hs-card-grip');
  await expect(grip).toBeInViewport();
  await expect(child).toBeInViewport();
  await page.evaluate(()=>{
    window.dragEvents=[];
    for(const name of ['dragstart','drop'])document.addEventListener(name,e=>{
      window.dragEvents.push([name,e.target.closest('[data-block]')?.dataset.block]);
    },true);
  });
  const childId=await child.getAttribute('data-block');
  await grip.dragTo(child.locator('.hs-card-copy'));
  expect(await page.evaluate(()=>window.dragEvents)).toEqual([['dragstart','home-hero'],['drop',childId]]);
  await expect(hero.locator('[data-depth="1"]')).toHaveAttribute('data-block',childId);
  await page.locator('#homeInsertTarget').selectOption('root');
  await page.locator('#blockLibrary [data-add="HOME_GROUP"]').click();
  await expect(tree.locator('[data-depth="0"]')).toHaveCount(2);
});

test('Homepage Studio adds every library module and previews each device',async({page})=>{
  await page.setViewportSize(sizes.desktop);
  const failures=captureRuntimeFailures(page),bootstrap=homepageStudioBootstrap();
  await page.route('**/api/**',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(route.request().url().endsWith('/api/admin/page-studio/homepage-studio')?bootstrap:{})}));
  await page.goto('/homepage-studio.html',{waitUntil:'domcontentloaded'});
  await expect(page.locator('#blockLibrary [data-add]')).toHaveCount(homepageLibrary.length);
  expect(await page.locator('#blockLibrary [data-add]').evaluateAll(nodes=>nodes.map(node=>node.dataset.add))).toEqual(homepageLibrary);
  const search=page.locator('#moduleSearch'),category=page.locator('#moduleCategory');
  await search.fill('testimonial');
  await expect(page.locator('#blockLibrary [data-add]:visible')).toHaveCount(1);
  await search.fill('no-matching-module');
  await expect(page.locator('#blockLibrary [data-add]:visible')).toHaveCount(0);
  await search.press('Escape');
  await category.selectOption('WORK');
  await expect(page.locator('#blockLibrary [data-add]:visible')).toHaveCount(3);
  await category.selectOption('ALL');
  await expect(page.locator('#blockLibrary [data-add]:visible')).toHaveCount(homepageLibrary.length);

  for(const type of homepageLibrary){await page.locator(`#blockLibrary [data-add="${type}"]`).click();if(type==='NAVIGATION')await page.locator('#hsMenuSet').selectOption('named')}
  await expect(page.locator('#structureTree [data-block]')).toHaveCount(homepageLibrary.length+1);
  const editorBlockIds=await page.locator('#structureTree [data-block]').evaluateAll(nodes=>nodes.map(node=>node.dataset.block));
  expect(new Set(editorBlockIds).size).toBe(homepageLibrary.length+1);

  const frame=page.frameLocator('#homepagePreview');
  await expect(frame.locator('body')).toHaveClass(/homepage-studio-preview/);
  await expect(frame.locator('[data-home-studio-block] .ms-link')).toHaveText('All work');
  await expect(frame.locator('[data-home-studio-block]')).toHaveCount(homepageLibrary.length+1);
  const previewBlockIds=await frame.locator('[data-home-studio-block]').evaluateAll(nodes=>nodes.map(node=>node.dataset.homeStudioBlock));
  expect(previewBlockIds.sort()).toEqual([...editorBlockIds].sort());

  const reorderTarget=page.locator('#structureTree > [data-block]').nth(2);
  const targetId=await reorderTarget.getAttribute('data-block');
  const orderBefore=await page.locator('#structureTree > [data-block]').evaluateAll(nodes=>nodes.map(node=>node.dataset.block));
  await reorderTarget.locator(':scope > .hs-card-actions [data-action="up"]').click();
  const orderAfter=await page.locator('#structureTree > [data-block]').evaluateAll(nodes=>nodes.map(node=>node.dataset.block));
  expect(orderAfter.indexOf(targetId)).toBe(orderBefore.indexOf(targetId)-1);

  const customCard=page.locator('#structureTree .hs-card-copy small').filter({hasText:'HTML / CSS / JS'}).locator('xpath=ancestor::article[1]');
  await customCard.locator(':scope > .hs-card-actions [data-action="edit"]').click();
  await page.locator('[data-field="js"]').fill("throw new Error('Homepage Studio audit sentinel')");
  const customFrame=frame.frameLocator('.homepage-studio-code iframe');
  await expect(customFrame.locator('#hs-code-error')).toContainText('Homepage Studio audit sentinel');

  for(const device of ['tablet','mobile','desktop']){
    await page.locator(`[data-device="${device}"]`).click();
    await expect(page.locator('#previewViewport')).toHaveAttribute('data-device',device);
    await expect(page.locator('#previewLabel')).toContainText(device.toUpperCase());
    await expectNoFrameOverflow(frame,`Homepage Studio canvas ${device}`);
  }
  await expectNoPageOverflow(page,'Homepage Studio editor desktop');
  expect(failures.some(failure=>failure.includes('Homepage Studio audit sentinel'))).toBe(true);
  expect(failures.filter(failure=>!failure.includes('Homepage Studio audit sentinel'))).toEqual([]);
});

test('Homepage Studio controls responsive spacing, duplicate review and revision recovery',async({page})=>{
  await page.setViewportSize(sizes.desktop);
  const bootstrap=homepageStudioBootstrap(),revisionLayout={version:1,blocks:[{...bootstrap.state.draft.blocks[0],data:{sectionKey:'hero',label:'Recovered hero'}}]};
  await page.route('**/api/admin/page-studio/**',async route=>{
    const url=new URL(route.request().url()),path=url.pathname,method=route.request().method();
    if(path.endsWith('/homepage-studio/revisions/revision-1/restore')&&method==='POST')return route.fulfill({json:{state:{...bootstrap.state,draft:revisionLayout,updatedAt:'2026-12-16T10:00:00.000Z'},notice:'Revision restored to draft. Publish when the preview is ready.'}});
    if(path.endsWith('/homepage-studio/revisions'))return route.fulfill({json:{revisions:[{id:'revision-1',revision:3,createdAt:'2026-12-16T09:00:00.000Z',summary:'Published Homepage Studio layout'}]}});
    if(path.endsWith('/homepage-studio'))return route.fulfill({json:bootstrap});
    return route.fulfill({json:{}});
  });
  await page.goto('/homepage-studio.html',{waitUntil:'domcontentloaded'});
  const heroCard=page.locator('#structureTree [data-block="home-hero"]');
  await heroCard.locator('[data-action="edit"]').click();
  await page.locator('[data-field="paddingTop"]').fill('77');
  await page.locator('[data-layout-flag="hideMobile"]').check();
  const frame=page.frameLocator('#homepagePreview');
  await expect(frame.locator('main > .hero')).toHaveCSS('padding-top','77px');
  await page.locator('[data-device="mobile"]').click();
  await expect(frame.locator('main > .hero')).toBeHidden();
  await page.locator('[data-device="desktop"]').click();
  await expect(frame.locator('main > .hero')).toBeVisible();

  await page.locator('#blockLibrary [data-add="PROOF_STRIP"]').click();
  const proof=page.locator('#structureTree [data-block]').filter({has:page.locator('.hs-card-copy small').filter({hasText:'TRUST / OUTCOMES STRIP'})}).last();
  await proof.locator(':scope > .hs-card-actions [data-action="duplicate"]').click();
  await page.locator('#structureTree [data-block].is-selected [data-action="edit"]').click();
  await expect(page.locator('[data-duplicate-warning]')).toContainText('POSSIBLE DUPLICATE CONTENT');

  await page.locator('#homepageRevisions').click();
  await expect(page.locator('#homepageRevisionDialog')).toBeVisible();
  page.once('dialog',dialog=>dialog.accept());
  await page.locator('[data-restore-homepage-revision="revision-1"]').click();
  await expect(page.locator('#saveState')).toHaveText('REVISION RESTORED');
  await expect(page.locator('#structureTree')).toContainText('Recovered hero');
});

test('Homepage Studio edits each native section and saves the conversion preset to draft',async({page},info)=>{
  const source=await readFile(new URL('../src/lib/homepage-studio.ts',import.meta.url),'utf8');
  const keys=[...source.match(/HOMEPAGE_SECTION_KEYS=\[([^\]]+)]/) [1].matchAll(/'([a-z_]+)'/g)].map(m=>m[1]);
  expect(keys.length).toBeGreaterThanOrEqual(20);
  const bootstrap=homepageStudioBootstrap(),failures=captureRuntimeFailures(page);
  bootstrap.state.draft.blocks=keys.map(sectionKey=>({id:'home-'+sectionKey,type:'HOME_SECTION',widgetVersion:1,enabled:true,data:{sectionKey,label:sectionKey},children:[]}));
  let saved;
  await page.route('**/api/**',route=>{
    if(!route.request().url().endsWith('/api/admin/page-studio/homepage-studio'))return route.fulfill({json:{}});
    if(route.request().method()==='PATCH'){
      saved=route.request().postDataJSON().layout;
      bootstrap.state.draft=saved;
    }
    return route.fulfill({json:bootstrap});
  });
  await page.setViewportSize(sizes.desktop);
  await page.goto('/homepage-studio.html');
  for(const key of keys){
    await page.locator('#structureTree [data-block="home-'+key+'"] [data-action="edit"]').first().click();
    await page.locator('#inspectorForm [data-field="label"]').fill('Edited '+key);
    await page.locator('[data-field="paddingBottom"]').fill('32');
    await expect(page.locator('[data-layout-flag]')).toHaveCount(3);
  }
  await page.locator('#homepagePresetSelect').selectOption('client-conversion');
  page.once('dialog',d=>d.accept());
  await page.locator('#applyHomepagePreset').click();
  await page.locator('#saveDraft').click();
  await expect(page.locator('#saveState')).toHaveText('DRAFT SAVED');
  expect(saved.blocks.at(-1).data.sectionKey).toBe('contact');
  for(const key of keys)expect(saved.blocks.find(b=>b.data.sectionKey===key).data).toMatchObject({label:'Edited '+key,paddingBottom:32});
  const frame=page.frameLocator('#homepagePreview');
  await expect(frame.locator('main > [data-home-studio-block]')).toHaveCount(keys.length);
  await page.screenshot({path:info.outputPath('studio-inspector.png')});
  expect(failures).toEqual([]);
});

test('legacy proof appears only when explicitly enabled',async({page})=>{
  await page.route('**/api/**',route=>{
    const url=new URL(route.request().url());
    if(url.pathname==='/api/public/page-studio/homepage-layout')return route.fulfill({json:{live:false,homepageSections:[]}});
    return route.fulfill({json:{settings:{},projects:[],brands:[],content:[],testimonials:[]}});
  });
  await page.goto('/',{waitUntil:'domcontentloaded'});
  await page.waitForTimeout(500);
  await expect(page.locator('[data-home-studio-legacy-proof]')).toHaveCount(0);
  await page.unroute('**/api/**');
  await page.route('**/api/**',route=>{
    const url=new URL(route.request().url());
    if(url.pathname==='/api/public/page-studio/homepage-layout')return route.fulfill({json:{live:false,homepageSections:[{key:'proof',enabled:true,sortOrder:2,config:{heading:'Explicit proof'}}]}});
    return route.fulfill({json:{settings:{},projects:[],brands:[],content:[],testimonials:[]}});
  });
  await page.goto('/',{waitUntil:'domcontentloaded'});
  await expect(page.locator('[data-home-studio-legacy-proof]')).toContainText('Explicit proof');
});

test('Homepage Studio hides custom-code error details outside Studio preview',async({page})=>{
  await page.setViewportSize(sizes.desktop);
  await page.route('**/api/**',route=>route.fulfill({status:200,contentType:'application/json',body:'{}'}));
  await page.goto('/',{waitUntil:'domcontentloaded'});
  await page.evaluate(()=>window.HomepageStudioRuntime.applyLayout({live:true,preview:false,layout:{blocks:[{id:'public-code-audit',type:'CUSTOM_CODE',enabled:true,data:{html:'<p>Public custom code</p>',js:"throw new Error('private implementation detail')",height:180},children:[]}]},settings:{},resolvedSections:{},projects:[],brands:[],trustedOrigins:[]}));
  const publicFrame=page.locator('.homepage-studio-code iframe');
  await expect(publicFrame).toBeVisible();
  await expect(publicFrame).not.toHaveAttribute('srcdoc',/hs-code-error|reportStudioError/);
});

for(const [name,viewport] of Object.entries({tablet:sizes.tablet,mobile:sizes.mobile}))test(`Page Studio editor shell fits the ${name} viewport`,async({page})=>{
  await page.setViewportSize(viewport);
  const failures=captureRuntimeFailures(page),bootstrap=pageStudioBootstrap();
  await page.route('**/api/admin/page-studio/**',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(route.request().url().endsWith('/bootstrap')?bootstrap:{})}));
  await page.goto('/page-studio.html',{waitUntil:'domcontentloaded'});
  await page.locator('#widgetLibrary [data-widget-type="HERO"]').click();
  await expect(page.frameLocator('#studioCanvas').locator('[data-widget="HERO"]')).toBeVisible();
  await expectNoPageOverflow(page,`Page Studio editor ${name}`);
  expect(failures).toEqual([]);
});

for(const [name,viewport] of Object.entries({tablet:sizes.tablet,mobile:sizes.mobile}))test(`Homepage Studio editor shell fits the ${name} viewport`,async({page})=>{
  await page.setViewportSize(viewport);
  const failures=captureRuntimeFailures(page),bootstrap=homepageStudioBootstrap();
  await page.route('**/api/**',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(route.request().url().endsWith('/api/admin/page-studio/homepage-studio')?bootstrap:{})}));
  await page.goto('/homepage-studio.html',{waitUntil:'domcontentloaded'});
  await page.locator('#blockLibrary [data-add="PROOF_STRIP"]').click();
  await expect(page.frameLocator('#homepagePreview').locator('[data-home-studio-block]')).toHaveCount(2);
  await expectNoPageOverflow(page,`Homepage Studio editor ${name}`);
  expect(failures).toEqual([]);
});

for(const [name,viewport] of Object.entries(sizes))test(`homepage remains responsive at ${name} viewport`,async({page})=>{
  await page.setViewportSize(viewport);
  const failures=captureRuntimeFailures(page);
  await page.route('**/api/**',route=>route.fulfill({status:200,contentType:'application/json',body:'{}'}));
  await page.goto('/?homepage-studio-preview=1',{waitUntil:'domcontentloaded'});
  await expect(page.locator('body')).toHaveClass(/homepage-studio-preview/);
  await expectNoPageOverflow(page,`homepage ${name}`);
  expect(failures).toEqual([]);
});

for(const [name,viewport] of Object.entries(sizes))test(`public homepage renders real content at ${name} viewport`,async({page})=>{
  await page.setViewportSize(viewport);
  const failures=captureRuntimeFailures(page);
  await page.route('**/api/**',route=>route.fulfill({status:200,contentType:'application/json',body:'{}'}));
  await page.goto('/',{waitUntil:'domcontentloaded'});
  await expect(page.locator('#header')).toBeVisible();
  await expect(page.locator('#header .brand')).toHaveAccessibleName(/Mahmudul Hassan home/i);
  await expect(page.locator('.hero-title')).toContainText('I turn products');
  await expect(page.locator('#work h2')).toContainText('Selected work');
  await expect(page.locator('#services h2')).toContainText('What do you');
  await expect(page.locator('#contact h2')).toContainText('working on?');
  await expectNoPageOverflow(page,`public homepage ${name}`);
  expect(failures).toEqual([]);
});

for(const [name,viewport] of Object.entries(sizes))test('legacy Soft Future stays dark in both Studios '+name,async({page})=>{
  await page.setViewportSize(viewport);
  await page.route('**/api/**',r=>r.fulfill({json:{settings:{},projects:[],brands:[],content:[],testimonials:[]}}));
  await page.route('**/missing-logo.svg',r=>r.fulfill({status:404,body:''}));
  await page.goto('/page-studio-frame.html');
  const blocks=['HERO','TRUST_STRIP'].map((kind,i)=>{
    const block=baseBlock(kind,i);
    if(kind==='HERO')block.data={eyebrow:'PREVIEW',heading:'Design direction',text:'A focused introduction.',ctaUrl:'/#contact',ctaLabel:'Start a conversation'};
    Object.assign(block.style,{customClass:'ps-theme-soft',backgroundColor:'#f1f0eb',textColor:'#111714',borderRadius:24});
    return block;
  });
  await page.evaluate(blocks=>window.PageStudioRenderer.render({page:{blocks},editor:true,
    navigationPreset:{items:Array.from({length:11},(_,i)=>({label:'Section '+i,url:'/'}))},
    dynamic:{brands:[{name:'Studio sample',logoAsset:'/missing-logo.svg'}],settings:{siteName:'Test studio'}}}),blocks);
  const section=page.locator('.ps-theme-soft').first();
  await expect(section).toBeVisible();
  await expect(section).not.toHaveCSS('background-color','rgb(241, 240, 235)');
  await expect(page.locator('.ps-trust-track strong').first()).toHaveText('Studio sample');
  await expectNoPageOverflow(page,name);
  await page.screenshot({path:'test-results/soft-page-'+name+'.png'});
  await page.goto('/?homepage-studio-preview=1');
  await page.evaluate(()=>window.HomepageStudioRuntime.applyLayout({preview:true,layout:{blocks:[
    {type:'HOME_SECTION',id:'soft-skills',enabled:true,data:{sectionKey:'skills',visualStyle:'SOFT_FUTURE',backgroundStyle:'SOLID',backgroundColor:'#f1f0eb',accentColor:'#225c4b',textColor:'#111714'}}
  ]}}));
  const skills=page.locator('#skills[data-home-visual=SOFT_FUTURE]');
  await expect(skills).toBeVisible();
  await expect(skills).not.toHaveCSS('background-color','rgb(241, 240, 235)');
  await skills.scrollIntoViewIfNeeded();
  await page.screenshot({path:'test-results/soft-home-'+name+'.png'});
});

test('Homepage Studio keeps edits made while saving and stops pending publish',async({page})=>{
  const bootstrap=homepageStudioBootstrap();
  let release;
  const hold=new Promise(resolve=>{release=resolve});
  const writes=[];
  let publishes=0;
  await page.route('**/api/**',async route=>{
    const req=route.request();
    if(req.url().endsWith('/homepage-studio/publish'))publishes++;
    if(!req.url().endsWith('/homepage-studio'))return route.fulfill({json:{}});
    if(req.method()==='PATCH'){
      const payload=req.postDataJSON();
      writes.push(payload);
      if(writes.length===1)await hold;
      bootstrap.state.draft=payload.layout;
      bootstrap.state.updatedAt='2026-12-16T09:00:0'+writes.length+'.000Z';
    }
    await route.fulfill({json:bootstrap});
  });
  await page.setViewportSize(sizes.desktop);
  await page.goto('/homepage-studio.html',{waitUntil:'domcontentloaded'});
  await page.locator('#structureTree [data-block="home-hero"] [data-action="edit"]').first().click();
  const input=page.locator('[data-field="paddingTop"]');
  await input.fill('55');
  await page.locator('#publishLayout').click();
  await expect.poll(()=>writes.length).toBe(1);
  await input.fill('88');
  release();
  await expect(page.locator('#saveState')).toHaveText('UNSAVED DRAFT');
  await page.locator('#saveDraft').click();
  await expect(page.locator('#saveState')).toHaveText('DRAFT SAVED');
  expect(writes[1].expectedUpdatedAt).toBe('2026-12-16T09:00:01.000Z');
  expect(JSON.stringify(writes[1].layout)).toContain('"paddingTop":88');
  expect(publishes).toBe(0);
});

test('Page Studio undo keeps current server version and publish uses last saved draft',async({page})=>{
  const bootstrap=pageStudioBootstrap(),versions=[];
  const original=bootstrap.pages[0];
  original.updatedAt='2026-12-16T09:00:00.000Z';
  await page.route('**/api/admin/page-studio/**',route=>{
    const req=route.request();
    if(req.url().endsWith('/bootstrap'))return route.fulfill({json:bootstrap});
    if(req.method()==='PATCH'){
      const body=req.postDataJSON();
      versions.push(body.updatedAt);
      Object.assign(original,body,{updatedAt:'2026-12-16T09:00:0'+versions.length+'.000Z'});
      return route.fulfill({json:{page:original}});
    }
    if(req.url().endsWith('/preflight'))return route.fulfill({json:{issues:[]}});
    if(req.url().endsWith('/publish')){
      versions.push(req.postDataJSON().expectedUpdatedAt);
      return route.fulfill({json:{page:{...original,status:'PUBLISHED'},url:original.path}});
    }
    return route.fulfill({json:{}});
  });
  await page.setViewportSize(sizes.desktop);
  await page.goto('/page-studio.html',{waitUntil:'domcontentloaded'});
  const heading=page.locator('#widgetLibrary [data-widget-type="HEADING"]');
  await heading.click();
  await page.locator('#deselectBlock').click();
  await heading.click();
  await page.locator('#studioSave').click();
  await expect(page.locator('#studioSaveState')).toHaveText('SAVED');
  await page.locator('#studioUndo').click();
  await page.locator('#studioPublish').click();
  await expect(page.locator('#preflightDialog')).toBeVisible();
  await page.locator('#publishReviewed').click();
  await expect(page.locator('#studioSaveState')).toHaveText('PUBLISHED');
  expect(original.blocks).toHaveLength(1);
  expect(versions).toEqual([0,1,2].map(i=>'2026-12-16T09:00:0'+i+'.000Z'));
});

for(const name of ['page','homepage'])test(name+' Studio toolbar fits intermediate widths',async({page},info)=>{
  const isPage=name==='page',prefix=isPage?'studio':'hs';
  const bootstrap=isPage?pageStudioBootstrap():homepageStudioBootstrap();
  await page.route('**/api/**',route=>route.fulfill({json:bootstrap}));
  await page.goto('/'+name+'-studio.html');
  await expect(page.locator(isPage?'#widgetLibrary .widget-card':'#blockLibrary [data-add]').first()).toBeVisible();
  for(const width of [1440,1361,1280,1181,1024,821,768,540,390]){
    await page.setViewportSize({width,height:850});
    const overflow=await page.locator('.'+prefix+'-actions > *').evaluateAll(items=>items.filter(el=>{
      const r=el.getBoundingClientRect();
      return r.width && (r.left<0||r.right>document.documentElement.clientWidth+1);
    }).map(el=>el.textContent));
    expect(overflow,'at '+width).toEqual([]);
    if([1280,1024,390].includes(width))await page.locator('.'+prefix+'-topbar').screenshot({path:info.outputPath(name+width+'.png')});
  }
});

for(const [name,viewport] of Object.entries(sizes))test('new page dialog closes without validating at '+name,async({page},info)=>{
  await page.setViewportSize(viewport);
  const data=pageStudioBootstrap(),example=data.pages[0],created=[];
  data.pages=[];
  data.templates=[{id:'blank',slug:'blank',name:'Blank',category:'General',blocks:[]}];
  await page.route('**/api/admin/page-studio/**',async route=>{
    const request=route.request(),url=new URL(request.url());
    if(url.pathname.endsWith('/bootstrap'))return route.fulfill({json:data});
    if(request.method()==='POST'&&url.pathname.endsWith('/pages')){
      const payload=request.postDataJSON();created.push(payload);
      return route.fulfill({json:{page:{...example,...payload,id:'created-page'}}});
    }
    return route.fulfill({json:{}});
  });
  await page.goto('/page-studio.html');
  const opener=page.locator('#emptyNewPage'),dialog=page.locator('#newPageDialog'),title=page.locator('#newPageTitle');
  await opener.click();
  await expect(title).toBeFocused();
  if(name!=='tablet')await dialog.screenshot({path:info.outputPath('new-page-dialog.png')});
  await dialog.getByRole('button',{name:'Close'}).click();
  await expect(dialog).toBeHidden();
  expect(created).toHaveLength(0);
  await opener.click();
  await dialog.getByRole('button',{name:'CREATE PAGE'}).click();
  await expect(title).toBeFocused();
  expect(await title.evaluate(input=>input.validity.valueMissing)).toBe(true);
  await title.fill('Draft Example');
  await page.locator('#newPageSlug').fill('Invalid slug');
  await dialog.getByRole('button',{name:'CANCEL'}).click();
  await expect(dialog).toBeHidden();
  expect(created).toHaveLength(0);
  await opener.click();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await opener.click();
  await title.fill('Draft Example');
  await expect(page.locator('#newPageSlug')).toHaveValue('draft-example');
  await dialog.getByRole('button',{name:'CREATE PAGE'}).click();
  await expect(dialog).toBeHidden();
  await expect(page.locator('#studioCurrentTitle')).toHaveText('Draft Example');
  expect(created).toHaveLength(1);
  expect(created[0]).toMatchObject({title:'Draft Example',slug:'draft-example',status:'DRAFT'});
});

test('visual editing, preview, copies, autosave retry and revision compare',async({page})=>{
  await page.setViewportSize(sizes.desktop);
  const data=pageStudioBootstrap(),errors=[];
  let saves=0,latest=null;
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/api/admin/page-studio/**',route=>{
    const req=route.request();
    if(req.url().endsWith('/bootstrap'))return route.fulfill({json:data});
    if(req.url().endsWith('/revisions'))return route.fulfill({json:{revisions:[{id:'old',revision:1,createdAt:data.pages[0].updatedAt,summary:'Old version',snapshot:{title:'Previous page',blocks:[]}}]}});
    if(req.method()==='PATCH'){
      latest=req.postDataJSON();
      if(!saves++)return route.fulfill({status:503,json:{error:'Temporary failure'}});
      return route.fulfill({json:{page:latest}});
    }
    return route.fulfill({json:{}});
  });
  await page.goto('/page-studio.html');
  const canvas=page.frameLocator('#studioCanvas'),headings=canvas.locator('[data-widget=HEADING] h2');
  await page.locator('[data-try-widget=HEADING]').click();
  await expect(page.frameLocator('.studio-widget-demo iframe').locator('[data-widget=HEADING]')).toHaveCount(1);
  await expect(headings).toHaveCount(0);
  await page.locator('.studio-widget-demo [data-add]').click();
  await expect(headings).toHaveCount(1);
  await headings.click();
  await expect(headings).toHaveAttribute('contenteditable','plaintext-only');
  await page.keyboard.type('Direct canvas heading');
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-block-data=text]').first()).toHaveValue('Direct canvas heading');
  await page.locator('#studioQuickTools [data-copy]').click();
  await page.locator('#studioQuickTools [data-paste]').click();
  await expect(headings).toHaveCount(2);
  await expect(page.locator('#studioSaveRetry')).toBeVisible();
  await page.locator('#studioSaveRetry').click();
  await expect(page.locator('#studioSaveState')).toHaveText('SAVED');
  expect(latest.blocks[0].id).not.toBe(latest.blocks[1].id);
  expect(latest.blocks[1].data.text).toBe('Direct canvas heading');
  await page.locator('[data-studio-tab=manage]').click();
  await page.locator('[data-manager=revisions]').click();
  await page.locator('.revision-diff summary').click();
  await expect(page.locator('.revision-diff')).toContainText('Previous page');
  await expect(page.locator('.revision-diff')).toContainText('Added');
  expect(errors).toEqual([]);
});

for(const name of ['desktop','mobile'])test('responsive inspector isolates device overrides '+name,async({page},info)=>{
  await page.setViewportSize(sizes[name]);
  await openPicker(page);
  expect(await page.locator('#widgetLibrary').evaluate(el=>getComputedStyle(el).scrollbarColor)).not.toBe('auto');
  await page.screenshot({path:info.outputPath('rails.png')});
  await page.locator('#widgetLibrary [data-widget-type=HEADING]').click();
  const heading=page.frameLocator('#studioCanvas').locator('[data-widget=HEADING] h2');
  const size=page.locator('[data-device-style=fontSize]');
  const choose=device=>page.locator('[data-override-device='+device+']').click();
  await choose('desktop');
  await expect(heading).toBeVisible();
  const initial=await heading.evaluate(el=>getComputedStyle(el).fontSize);
  await page.locator('[data-studio-preset=spacingPreset]').selectOption('TIGHT');
  await choose('mobile');
  await size.fill('27');
  await expect(heading).toHaveCSS('font-size','27px');
  await choose('desktop');
  await expect(heading).toHaveCSS('font-size',initial);
  await size.fill('56');
  await choose('tablet');
  await expect(heading).toHaveCSS('font-size','56px');
  await size.fill('42');
  await expect(heading).toHaveCSS('font-size','42px');
  await choose('mobile');
  await expect(size).toHaveValue('27');
  await page.locator('[data-reset-device]').click();
  await expect(heading).toHaveCSS('font-size','42px');
  await page.locator('[data-copy-device]').click();
  await expect(heading).toHaveCSS('font-size','56px');
  await size.scrollIntoViewIfNeeded();
  await page.screenshot({path:info.outputPath('inspector.png')});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBeTruthy();
});

test('global widget presets apply only on insertion',async({page})=>{
  await page.setViewportSize(sizes.desktop);
  const data=pageStudioBootstrap();
  await page.route('**/api/admin/page-studio/**',route=>{
    const req=route.request();
    if(req.url().endsWith('/bootstrap'))return route.fulfill({json:data});
    if(req.url().endsWith('/config'))return route.fulfill({json:{config:{...data.config,...req.postDataJSON()}}});
    return route.fulfill({json:{page:req.postDataJSON()}});
  });
  await page.goto('/page-studio.html');
  const insert=page.locator('#widgetLibrary [data-widget-type=HEADING]');
  await insert.click();
  await page.locator('[data-studio-tab=manage]').click();
  await page.locator('[data-default-style=colorPreset]').selectOption('PAPER');
  await page.locator('[data-default-style=typographyPreset]').selectOption('EDITORIAL');
  await page.locator('#saveConfig').click();
  await page.locator('[data-studio-tab=widgets]').click();
  await insert.click();
  const headings=page.frameLocator('#studioCanvas').locator('[data-widget=HEADING]');
  await expect(headings).toHaveCount(2);
  await expect(headings.first()).not.toHaveClass(/ps-color-paper/);
  await expect(headings.last()).toHaveClass(/ps-color-paper/);
  await expect(headings.last()).toHaveClass(/ps-type-editorial/);
});

for(const [device,size] of Object.entries(sizes)){
  test('Homepage Studio module clipboard and history '+device,async({page},info)=>{
    await page.setViewportSize(size);
    const failures=captureRuntimeFailures(page),data=homepageStudioBootstrap();
    await page.route('**/api/**',route=>route.fulfill({json:data}));
    await page.goto('/homepage-studio.html',{waitUntil:'domcontentloaded'});
    const tree=page.locator('#structureTree');
    await page.locator('#homeInsertTarget').selectOption('in:home-hero');
    await page.locator('#blockLibrary [data-add="FAQ"]').click();
    await page.locator('#homeCopy').click();
    await page.locator('#homeInsertTarget').selectOption('root');
    await page.locator('#homePaste').click();
    const cards=tree.locator('[data-block]');
    await expect(cards).toHaveCount(3);
    expect(new Set(await cards.evaluateAll(items=>items.map(item=>item.dataset.block))).size).toBe(3);
    await page.locator('#homePaste').scrollIntoViewIfNeeded();
    await page.screenshot({path:info.outputPath('clipboard.png')});
    await page.keyboard.press('Control+z');
    await expect(cards).toHaveCount(2);
    await page.keyboard.press('Control+Shift+z');
    await expect(cards).toHaveCount(3);
    expect(failures).toEqual([]);
  });
}
test('Page Studio keyboard history and duplication',async({page},info)=>{
  const data=pageStudioBootstrap();
  await page.setViewportSize(sizes.desktop);
  await page.route('**/api/admin/page-studio/**',route=>route.fulfill({json:route.request().method()==='PATCH'?{page:route.request().postDataJSON()}:data}));
  await page.goto('/page-studio.html');
  await page.locator('#widgetLibrary [data-widget-type=HEADING]').first().click();
  const headings=page.frameLocator('#studioCanvas').locator('[data-widget=HEADING]');
  await expect(headings).toHaveCount(1);
  await page.keyboard.press('Control+d');
  await expect(headings).toHaveCount(2);
  await page.keyboard.press('Control+z');
  await expect(headings).toHaveCount(1);
  await page.keyboard.press('Control+y');
  await expect(headings).toHaveCount(2);
  await page.keyboard.press('Control+s');
  await expect(page.locator('#studioSaveState')).toHaveText('SAVED');
  await page.screenshot({path:info.outputPath('page.png')});
});

test('Homepage Studio copies groups with detached child IDs and saves the draft only',async({page})=>{
  const data=homepageStudioBootstrap(),writes=[];
  await page.route('**/api/**',route=>{
    const req=route.request();
    if(req.method()!=='GET'){
      writes.push([req.method(),new URL(req.url()).pathname]);
      data.state.draft=req.postDataJSON().layout;
    }
    return route.fulfill({json:data});
  });
  await page.goto('/homepage-studio.html',{waitUntil:'domcontentloaded'});
  const target=page.locator('#homeInsertTarget');
  await target.selectOption('root');
  await page.locator('#blockLibrary [data-add=HOME_GROUP]').click();
  const group=page.locator('#structureTree [data-depth="0"]').nth(1);
  await target.selectOption('in:'+await group.getAttribute('data-block'));
  await page.locator('#blockLibrary [data-add=FAQ]').click();
  await group.locator(':scope > .hs-card-head .hs-card-copy').click();
  await page.keyboard.press('Control+c');
  await target.selectOption('root');
  await page.locator('#homePaste').click();
  await page.keyboard.press('Control+s');
  await expect(page.locator('#saveState')).toHaveText('DRAFT SAVED');
  expect(writes).toEqual([['PATCH','/api/admin/page-studio/homepage-studio']]);
  const [,first,copy]=data.state.draft.blocks;
  expect(copy.id).not.toBe(first.id);
  expect(copy.children[0].id).not.toBe(first.children[0].id);
  expect(copy.children[0].data).toEqual(first.children[0].data);
});

for(const device of ['desktop','mobile'])test('preview selection and opt-in server autosave '+device,async({page},info)=>{
  const data=homepageStudioBootstrap(),writes=[];
  await page.setViewportSize(sizes[device]);
  await page.route('**/api/**',route=>{
    if(route.request().method()==='PATCH'){
      writes.push(route.request().url());
      data.state.draft=route.request().postDataJSON().layout;
    }
    return route.fulfill({json:data});
  });
  await page.goto('/homepage-studio.html');
  await expect(page.locator('#hsAutosave')).not.toBeChecked();
  await page.locator('#homeInsertTarget').selectOption('root');
  await page.locator('#blockLibrary [data-add=FAQ]').click();
  const id=await page.locator('#structureTree .is-selected').getAttribute('data-block');
  await page.locator('#blockLibrary [data-add=ANNOUNCEMENT]').click();
  await page.locator('#hsPick').check();
  const node=page.frameLocator('#homepagePreview').locator('[data-home-studio-block="'+id+'"]');
  await node.click({position:{x:15,y:15}});
  await expect(page.locator('#structureTree .is-selected')).toHaveAttribute('data-block',id);
  expect(writes).toHaveLength(0);
  await page.locator('#hsAutosave').check();
  await page.screenshot({path:info.outputPath('modes.png')});
  await expect(page.locator('#saveState')).toHaveText('DRAFT SAVED');
  expect(writes).toHaveLength(1);
  expect(data.state.draft.blocks).toHaveLength(3);
});
