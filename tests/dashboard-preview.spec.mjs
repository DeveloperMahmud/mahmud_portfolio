import {test,expect} from '@playwright/test';

async function dashboard(page,role='ADMIN'){
  const now=new Date().toISOString();
  const checks=['Homepage','Skills','Navigation','SEO','Projects'].map((label,index)=>({
    label,action:['homepage-studio','skills','production-navigation','seo','projects'][index],
    checks:[{label:'Configured',pass:true},{label:'Published',pass:index!==1}]
  }));
  const diagnostics={backup:{recent:true},email:{configured:true,failedDeliveries:0},media:{incompleteRecords:0,failedUploads:0},incidents:{unresolved:0}};
  const calls=[];
  await page.route('**/api/**',route=>{
    const url=new URL(route.request().url()),path=url.pathname;
    calls.push(path);
    let data={};
    if(path.endsWith('/admin-config'))data={theme:{background:'#0b0d0c',panel:'#111512',text:'#f3f5ef',muted:'#aab2a8',accent:'#c5ff38'},security:{adminPath:'/admin'}};
    if(path.endsWith('/users'))data={users:[{id:'sample',email:'editor@example.invalid',role:'EDITOR',active:true,createdAt:now}]};
    if(path.endsWith('/control-center'))data={dependencies:{},flags:{},pageStudio:{}};
    if(path.endsWith('/maintenance/status'))data={database:true,counts:{projects:3,content:1,media:0}};
    if(path.endsWith('/maintenance/settings'))data={settings:{skillsConfig:[{name:'Adobe Photoshop',category:'Creative / Design',visible:true}]}};
    if(path.endsWith('/maintenance/inquiries'))data={inquiries:[{id:'sample',name:'Example inquiry',company:'Example studio',budget:'Discuss estimate',timeline:'Next month',email:'example@example.invalid',status:'NEW',message:'Design project',createdAt:now}]};
    if(path.endsWith('/creative-tools'))data={tools:[],total:12,pages:1,permissions:{role,canEdit:true},facets:{total:12,flagship:6,mini:6,published:0,draft:0,live:0,hidden:0}};
    if(path.endsWith('/me'))data={user:{id:'fixture',role,email:'test@example.invalid'}};
    if(path.endsWith('/projects'))data={projects:['Brand identity','Design system','Product visuals'].map((title,i)=>({id:String(i),title,updatedAt:now,status:i?'PUBLISHED':'DRAFT'}))};
    if(path.endsWith('/content'))data={content:[{type:'BLOG',publishedAt:now,status:'PUBLISHED'}]};
    if(path.endsWith('/brands'))data={brands:[{id:'sample',name:'Example brand',active:true,sortOrder:1,logoAsset:'/uploads/portfolio/1790966134276-drop.png'}]};
    if(path.endsWith('/activity'))data={activity:[{action:'EDIT',label:'Example edit',createdAt:now}]};
    const capacity={publicApi:{count:40,limit:500,windowMinutes:15,p50Ms:25,p95Ms:182,serverErrors:1},media:{records:12,images:10,bytes:1048576,quotaBytes:4194304,quotaPercent:25,providers:[{name:'Local',records:12}]},galleries:{projects:1,content:0,imageReferences:3,uniqueReferences:2,entries:[{title:'Example gallery',kind:'Project',count:3}]},delivery:{mode:'Local application storage',note:'No external storage configured.'},runtime:{label:'Application process',rssBytes:104857600,heapUsedBytes:52428800,uptimeSeconds:120,dashboardQueryMs:24,note:'Host CPU and CDN cache hits unavailable.'}};
    if(path.endsWith('/dashboard'))data={database:true,inquiries:12,previousInquiries:8,newInquiries:2,leads:[{status:'NEW',createdAt:now}],admin:role==='ADMIN'?{capacity,email:true,storage:'Local storage',whatsapp:false,backup:{completedAt:now},metrics:{projects:{trackedPublications30d:1}},diagnostics,checks}:null};
    if(path.endsWith('/report')){
      const from=url.searchParams.get('from')||now.slice(0,10);
      data={enabled:true,conversions:{totals:{sessions:100,starts:6,converted:2}},range:{from},overview:{visitors:4820,pageViews:7200,sessions:5000,projectViews:50,avgPagesPerSession:1.44,inquiries:2,conversionRate:0.04},pages:[{value:'/projects/example-long-page-title',views:52,visitors:40}],funnel:{},comparisons:{visitors:{previous:4000},pageViews:{previous:6500}},projects:[{title:'Example project with a longer title',views:50,visitors:30,avgEngagementMs:15000,inquiryAssists:2}],timeseries:Array.from({length:90},(_,i)=>({date:new Date(Date.parse(from)+i*86400000).toISOString().slice(0,10),pageViews:100+i*6+(i%4)*23}))};
    }
    return route.fulfill({json:data});
  });
  await page.goto('/admin.html#admin-dashboard',{waitUntil:'domcontentloaded'});
  await expect(page.locator('#dashboardSyncLabel')).toContainText('Updated',{timeout:15000});
  return calls;
}

for(const width of [1586,1366,768,390,320]){
  test('dashboard controls and real ratios at '+width,async({page})=>{
    await page.setViewportSize({width,height:992});
    await dashboard(page);
    const root=page.locator('#dashboardTab');
    expect(await root.evaluate(e=>e.scrollWidth<=e.clientWidth+1)).toBe(true);
    await expect(page.locator('#dashboardReadiness progress')).toHaveCount(5);
    await expect(page.locator('#dashboardReadiness progress').nth(1)).toHaveAttribute('value','50');
    await expect(page.locator('#dashPublished').locator('..').locator('progress')).toHaveJSProperty('value',2);
    await expect(page.locator('#dashPublished').locator('..')).toContainText('tracked only');
    await expect(page.locator('#dashVisitors').locator('..')).toContainText('+20.5%');
    await expect(page.locator('#dashInquiries').locator('..')).toContainText('+50%');
    if(process.env.DASHBOARD_SCREENSHOTS){
      await page.screenshot({path:process.env.DASHBOARD_SCREENSHOTS+'/glass'+width+'.png',fullPage:true,animations:'disabled'});
    }
    const heights=await page.locator('.dashboard-head-actions > *').evaluateAll(nodes=>nodes.map(n=>n.offsetHeight));
    expect(Math.max(...heights)-Math.min(...heights)).toBeLessThanOrEqual(1);
    await page.locator('#dashboardHealth').click();
    await expect(page.locator('#systemPanel')).toBeFocused();
    for(const days of [90,7]){
      await page.selectOption('#trafficRange',String(days));
      await expect(page.locator('.dashboard-chart span')).toHaveCount(days);
    }
    await page.locator('.widget-settings summary').click();
    await page.locator('#widgetChoices input').first().uncheck();
    await expect(page.locator('.dashboard-attention')).toBeHidden();
    await page.keyboard.press('Escape');
    await page.reload({waitUntil:'domcontentloaded'});
    await expect(page.locator('#dashboardSyncLabel')).toContainText('Updated');
    await expect(page.locator('.dashboard-attention')).toBeHidden();
    if(width===1586){
      await page.locator('[data-tab=activity]').first().click();
      await expect(page.locator('#activityFeed')).toContainText('Example edit');
      if(process.env.DASHBOARD_SCREENSHOTS)await page.screenshot({path:process.env.DASHBOARD_SCREENSHOTS+'/activity.png',animations:'disabled'});
      await page.fill('#activitySearch','absent');
      await expect(page.locator('#activityFeed')).toContainText('No matching events');
    }
  });
}
for(const role of ['VIEWER','MODERATOR','WRITER','EDITOR']){
  test('dashboard respects '+role+' permissions',async({page})=>{
    const calls=await dashboard(page,role);
    expect(calls.some(path=>path.endsWith('/report'))).toBe(false);
    expect(calls.some(path=>path.endsWith('/dashboard'))).toBe(role==='MODERATOR');
    await expect(page.locator('#dashboardReadiness')).toBeHidden();
    await expect(page.locator('#trafficRange')).toBeHidden();
    await expect(page.locator('[data-tab=activity]').first()).toBeVisible({visible:role==='MODERATOR'});
  });
}

test('failed dashboard and analytics refresh show unavailable data and permit retry',async({page})=>{
  await dashboard(page);
  await page.route('**/api/admin/maintenance/dashboard',route=>route.fulfill({status:503,json:{error:'Unavailable'}}));
  await page.route('**/api/admin/analytics/report*',route=>route.fulfill({status:503,json:{error:'Unavailable'}}));
  await page.locator('#dashboardRefresh').click();
  await expect(page.locator('#dashboardSyncLabel')).toContainText('Retry');
  await expect(page.locator('#dashboardRefresh')).toBeEnabled();
  await expect(page.locator('#dashboardHealth')).toContainText('unavailable');
  await expect(page.locator('#dashboardReadiness progress')).toHaveCount(0);
  await expect(page.locator('.dashboard-chart')).toHaveCount(0);
});
test('review drafts filters the library and readiness discloses its checks',async({page})=>{
  await dashboard(page);
  const skills=page.locator('#dashboardReadiness details').nth(1);
  await skills.locator('summary').click();
  await expect(skills).toContainText('Review');
  await page.getByRole('button',{name:'Review drafts'}).click();
  await expect(page.locator('#projectStatusFilter')).toHaveValue('DRAFT');
  await expect(page.locator('#projectList .project-item')).toHaveCount(1);
  if(process.env.DASHBOARD_SCREENSHOTS)await page.screenshot({path:process.env.DASHBOARD_SCREENSHOTS+'/library.png',animations:'disabled'});
});

for(const width of [1586,1024,390,320]){
  test('Creative Lab totals follow the dashboard typography at '+width,async({page})=>{
    await page.setViewportSize({width,height:960});
    await dashboard(page);
    const number=page.locator('#dashProjects');
    const family=await number.evaluate(el=>getComputedStyle(el).fontFamily);
    const size=await number.evaluate(el=>getComputedStyle(el).fontSize);
    expect(parseFloat(size)).toBeGreaterThanOrEqual(32);
    await page.evaluate(()=>window.openAdminTab('creative-tools'));
    if(width<=1050)await expect(page.locator('#adminMenuCurrent')).toHaveText(/creative lab/i);
    const stats=page.locator('#creativeManagerStats');
    await expect(stats.locator('strong').first()).toHaveText('12');
    await expect(stats.locator('strong').first()).toHaveCSS('font-family',family);
    await expect(stats.locator('strong').first()).toHaveCSS('font-size',size);
    expect(await stats.locator('span').first().evaluate(el=>parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(12);
    expect(await stats.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
    if(process.env.DASHBOARD_SCREENSHOTS){
      await page.screenshot({path:process.env.DASHBOARD_SCREENSHOTS+'/tools'+width+'.png',animations:'disabled'});
    }
  });
}

for(const width of [1920,1586,1366,768,390])test('workspace layout '+width,async({page})=>{
  await page.setViewportSize({width,height:900});
  await dashboard(page);
  const initialSidebar=await page.locator('.admin-sidebar').boundingBox();
  const click=selector=>page.locator(selector).first().evaluate(el=>el.click());
  for(const tab of ['projects','account','operations','maintenance','skills','inquiries']){
    await click(['skills','inquiries'].includes(tab)?'[data-maintenance-tab="'+tab+'"]':'[data-tab="'+tab+'"]');
    const target=page.locator(({projects:'#projectSearch',account:'#teamCreate',operations:'.ops-nav',maintenance:'#systemStatus',skills:'#maintenanceSkills',inquiries:'#inquiryList'})[tab]).first();
    await target.scrollIntoViewIfNeeded({timeout:8000});
    const sidebar=page.locator('.admin-sidebar');
    if(width>1050){
      const rect=await sidebar.boundingBox();
      expect(rect).toEqual(initialSidebar);
      expect([rect.x,rect.y,rect.width,rect.height]).toEqual([0,0,248,900]);
      await expect(page.locator('.admin-main')).toHaveCSS('overflow-y','auto');
    }else if(tab==='projects'){
      const toggle=page.locator('#adminMenuToggle');
      await toggle.click();
      await expect(sidebar).toBeVisible();
      await expect.poll(async()=>Math.round((await sidebar.boundingBox()).x)).toBe(0);
      expect((await sidebar.boundingBox()).height).toBe(900);
      await sidebar.evaluate(el=>el.scrollTop=el.scrollHeight);
      expect(await sidebar.evaluate(el=>el.scrollTop)).toBeGreaterThan(0);
      if(process.env.DASHBOARD_SCREENSHOTS)await page.screenshot({path:process.env.DASHBOARD_SCREENSHOTS+'/drawer'+width+'.png'});
      await page.keyboard.press('Escape');
      await expect(toggle).toHaveAttribute('aria-expanded','false');
    }
    if(process.env.DASHBOARD_SCREENSHOTS)await page.screenshot({path:process.env.DASHBOARD_SCREENSHOTS+'/'+tab+width+'.png'});
    expect(await target.evaluate(e=>e.scrollWidth<=e.clientWidth+1)).toBe(true);
    if(tab==='projects'){
      expect(await target.evaluate(e=>e.clientWidth)).toBeGreaterThan(180);
      if(width===1586){
        await page.evaluate(()=>document.addEventListener('animationstart',event=>{
          if(event.animationName==='project-reorder-confirm')document.body.dataset.reordered='yes';
        }));
        const saved=page.waitForRequest(r=>r.url().endsWith('/projects/reorder'),{timeout:4000});
        await page.locator('.project-drag-handle').nth(1).dragTo(page.locator('#projectList [data-project-id]').first(),{targetPosition:{x:45,y:12},timeout:4000});
        await expect(page.locator('body')).toHaveAttribute('data-reordered','yes');
        expect((await saved).postDataJSON().projectIds).toEqual(['1','0','2']);
        await expect(page.locator('#projectList [data-project-id]').first()).toHaveAttribute('data-project-id','1');
      }
    }
    if(tab==='skills'){
      const library=page.locator('#skillsList');
      await library.scrollIntoViewIfNeeded();
      expect(await library.evaluate(e=>e.scrollWidth<=e.clientWidth+1)).toBe(true);
      if(process.env.DASHBOARD_SCREENSHOTS)await page.screenshot({path:process.env.DASHBOARD_SCREENSHOTS+'/library'+width+'.png'});
    }
    if(tab==='operations'&&width===1586){
      const link=page.locator('.dashboard-site-link');
      await link.scrollIntoViewIfNeeded();
      await expect(link).toHaveCSS('align-items','center');
      if(process.env.DASHBOARD_SCREENSHOTS)await page.screenshot({path:process.env.DASHBOARD_SCREENSHOTS+'/sidebar.png'});
    }
    if(tab==='account'&&width>1000)expect(new Set(await page.locator('#teamEmail,#teamPassword,#teamRole').evaluateAll(nodes=>nodes.map(n=>n.offsetTop))).size).toBe(1);
    if(tab==='maintenance'){
      await expect(page.locator('.maintenance-subtabs')).toHaveCSS('position','static');
      if(width>=1586)await expect(page.locator('.maintenance-subtabs')).toHaveCSS('display','flex');
    }
    if(tab==='inquiries')await expect(page.locator('.inquiry-status').first()).toBeVisible({timeout:1000});
  }
});

for(const width of [1586,768,390])test('service shortcuts '+width,async({page})=>{
  await page.setViewportSize({width,height:900});
  await dashboard(page);
  const grid=page.locator('#dashboardStatus');
  await expect(grid.getByRole('button')).toHaveCount(6);
  const capacity=page.locator('#dashboardCapacity');
  await expect(capacity).toContainText('182 ms');
  await expect(capacity).toContainText('1 of 40');
  await expect(page.locator('#dashboardPerformance')).toContainText('2% submitted');
  expect(await capacity.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
  await capacity.locator('summary').click();
  await expect(capacity.locator('li')).toContainText('Example gallery');
  await expect(page.locator('.skip-link')).toHaveCSS('clip-path','inset(50%)');
  await page.locator('.skip-link').focus();
  await expect(page.locator('.skip-link')).toHaveCSS('clip-path','none');
  await capacity.locator('summary').focus();
  if(process.env.DASHBOARD_SCREENSHOTS)await capacity.screenshot({path:process.env.DASHBOARD_SCREENSHOTS+'/capacity'+width+'.png'});
  await grid.scrollIntoViewIfNeeded();
  if(process.env.DASHBOARD_SCREENSHOTS)await grid.screenshot({path:process.env.DASHBOARD_SCREENSHOTS+'/services'+width+'.png'});
  for(const [name,selector] of Object.entries({
    Database:'[data-ops-panel="health"] h2',Storage:'[data-ops-panel="media"] h2',
    Email:'[data-ops-panel="leads"] h2',Backup:'[data-ops-panel="backup"] h2',
    Analytics:'#analyticsTab h2',WhatsApp:'#settingWhatsappEnabled'
  })){
    const shortcut=grid.getByRole('button',{name:new RegExp(name)});
    if(width===1586)await shortcut.press('Enter');
    else await shortcut.click();
    await expect(page.locator(selector).first()).toBeVisible({timeout:2000});
    await expect(page.locator(selector).first()).toBeFocused({timeout:2000});
    await page.locator('[data-tab="dashboard"]').first().evaluate(el=>el.click());
  }
});
test('moderator health remains read-only',async({page})=>{
  await dashboard(page,'MODERATOR');
  await expect(page.locator('#dashboardCapacity')).toHaveCount(0);
  await expect(page.locator('#dashboardStatus')).toContainText('Database');
  await expect(page.locator('#dashboardStatus button')).toHaveCount(0);
});

for(const width of [1586,390])test('live settings and recovery '+width,async({page})=>{
  await page.setViewportSize({width,height:900});
  await dashboard(page);
  const open=selector=>page.locator(selector).first().evaluate(el=>el.click());
  const capture=async(name,selector)=>{
    if(process.env.DASHBOARD_SCREENSHOTS)await page.locator(selector).first().screenshot({path:process.env.DASHBOARD_SCREENSHOTS+'/'+name+width+'.png'});
  };
  await open('[data-tab="control-center"]');
  await expect(page.locator('[data-open-email]')).toBeVisible();
  await expect(page.locator('.email-setup input')).toHaveCount(0);
  await page.route('**/auth/admin-config',route=>route.request().method()==='PATCH'
    ?route.fulfill({json:route.request().postDataJSON()}):route.fallback());
  await page.fill('#workspaceName','Example team');
  await page.fill('#workspaceSubtitle','Studio');
  await page.locator('#workspaceIdentity form button').click();
  await expect(page.locator('.admin-brand').first()).toContainText('Example team');
  await capture('identity','#workspaceIdentity');
  await page.locator('[data-open-type]').click();
  await expect(page.locator('#siteTypography')).toBeVisible();
  await page.selectOption('#themeHeadingFont','EDITORIAL_SERIF');
  await expect(page.locator('#themeSwatch strong')).toHaveCSS('font-family',/Georgia|serif/i);
  await capture('fonts','#siteTypography');
  await open('[data-maintenance-tab="background"]');
  const canvas=page.locator('.background-preview canvas');
  await canvas.scrollIntoViewIfNeeded();
  const pixels=()=>canvas.evaluate(c=>c.toDataURL());
  const initial=await pixels();
  await expect.poll(async()=>await pixels()!==initial).toBe(true);
  await page.getByRole('button',{name:'Pause preview'}).click();
  const paused=await pixels();
  await page.locator('#particleLineOpacity').evaluate(el=>{el.value='.45';el.dispatchEvent(new Event('input',{bubbles:true}))});
  expect(await pixels()!==paused).toBe(true);
  await page.locator('.background-preview').hover({position:{x:20,y:30}});
  await expect(canvas).not.toHaveCSS('transform','none');
  await capture('particles','.background-preview');
  await open('[data-maintenance-tab="activity"]');
  await expect(page.locator('#activityList li')).not.toHaveCount(0);
  await page.locator('#activityList input').fill('unmatched-filter');
  await expect(page.locator('#activityList li')).toHaveCount(0);
  await page.locator('#activityList input').fill('');
  await capture('activity','#activityList');
  await open('[data-maintenance-tab="testimonials"]');
  await expect(page.locator('#testimonialList')).toContainText('No testimonials yet');
  await capture('emptyTestimonials','#testimonialList');
  await page.route('**/operations/health',route=>route.fulfill({status:503,json:{error:'Unavailable'}}));
  await open('[data-tab="operations"]');
  await expect(page.locator('#opsHealth')).toContainText('unavailable');
  await page.route('**/operations/health',route=>route.fulfill({json:{checks:[{service:'Database',status:'OK',message:'Connected'},{service:'Ask MH · last 24 hours',status:'UNKNOWN',message:'0 answered · 0 rate limited · 0 failed'},{service:'Image weight',status:'DEGRADED',message:'2 library images above 2 MiB.'},{service:'Project SEO',status:'UNKNOWN',message:'Project counts unavailable.'}],checkedAt:new Date().toISOString()}}));
  await page.route('**/operations/errors',route=>route.fulfill({json:{incidents:[]}}));
  await page.locator('#opsRefresh').click();
  await expect(page.locator('#opsHealth')).toContainText('Connected');
  await expect(page.locator('#opsHealth')).toContainText('0 rate limited');
  await expect(page.locator('#opsHealth')).toContainText('2 library images');
  await expect(page.locator('#opsHealth')).toContainText('Project counts unavailable');
  await page.route('**/operations/backups',route=>route.fulfill({json:{backups:[{
    id:'expired',status:'COMPLETE',createdAt:new Date().toISOString(),expired:true,downloadable:false
  }]}}));
  await page.locator('#opsRefresh').click();
  await open('[data-ops-pane="backup"]');
  await expect(page.locator('#backupHistory')).toContainText('Recovery copy expired');
  await expect(page.locator('#backupHistory a')).toHaveCount(0);
  await page.route('**/operations/backups/validate',route=>route.fulfill({json:{counts:{projects:1},conflicts:{}}}));
  await page.locator('#operationsBackupFile').setInputFiles({name:'example.json',mimeType:'application/json',buffer:Buffer.from('{"example":true}')});
  await expect(page.locator('#operationsRestoreBackup')).toBeEnabled();
  await page.locator('#operationsBackupFile').setInputFiles({name:'invalid.json',mimeType:'application/json',buffer:Buffer.from('invalid')});
  await expect(page.locator('#backupValidation')).toContainText('Validation failed');
  await expect(page.locator('#operationsRestoreBackup')).toBeDisabled();
});

for(const width of [1586,390])test('admin refinements '+width,async({page})=>{
  await page.setViewportSize({width,height:900});
  await dashboard(page);
  for(const [tab,selector] of Object.entries({
    'control-center':'#featureFlags .control-card',homepage:'.studio-admin__save',
    media:'.media-view-toggle',brands:'#brandSummary',account:'#teamUsers .team-user',
    analytics:'#analyticsProjects table',maintenance:'.maintenance-subtabs'
  })){
    await page.locator('[data-tab="'+tab+'"]').first().evaluate(el=>el.click());
    const target=page.locator(selector).first();
    await expect(target).toBeVisible({timeout:3000});
    await target.evaluate(el=>el.scrollIntoView({block:'center'}));
    if(process.env.DASHBOARD_SCREENSHOTS)await page.screenshot({path:process.env.DASHBOARD_SCREENSHOTS+'/new-'+tab+width+'.png'});
    if(tab==='control-center'){
      await expect(page.locator('#control-centerTab .system-savebar')).toHaveCSS('position','static');
      const centers=await target.evaluate(el=>[el,el.querySelector('.control-switch')].map(n=>{const r=n.getBoundingClientRect();return r.top+r.height/2}));
      expect(Math.abs(centers[0]-centers[1])).toBeLessThan(2);
    }
    if(tab==='homepage')await expect(target).toHaveCSS('position','static');
    if(tab==='brands')await expect(target).toContainText('Total brands');
    if(tab==='media')await expect(target.locator('.active')).not.toHaveCSS('color','rgb(9, 10, 9)');
    if(tab==='analytics'&&width>1000){
      const ratio=await page.evaluate(()=>document.querySelector('#analyticsProjects').clientWidth/document.querySelector('#analyticsPages').clientWidth);
      expect(ratio).toBeGreaterThan(1.35);
    }
  }
});

test('dashboard requests only six activity rows, full feed retains its default',async({page})=>{
  const limits=[];
  page.on('request',request=>{
    const url=new URL(request.url());
    if(url.pathname.endsWith('/maintenance/activity'))limits.push(url.searchParams.get('limit'));
  });
  await dashboard(page);
  expect(limits).toEqual(['6']);
  await page.evaluate(()=>window.openAdminTab('activity'));
  await expect(page.locator('#activityFeed')).toContainText('Example edit');
  expect(limits).toEqual(['6',null]);
});

for(const width of [1440,390])test('project actions and SEO hover align '+width,async({page})=>{
  await page.setViewportSize({width,height:900});
  await dashboard(page);
  const click=selector=>page.locator(selector).first().evaluate(el=>el.click());
  await page.route('**/api/admin/projects*',r=>r.fulfill({json:{projects:['Public work','Private work','Draft work'].map((title,i)=>({id:String(i),slug:'sample-'+i,title,visibility:'PUBLIC',status:i===2?'DRAFT':'PUBLISHED',clientOnly:i===1}))}}));
  await page.reload();
  await page.locator('#clientPortalLink').waitFor({state:'attached'});
  if(width>1000){
    const portal=page.locator('#clientPortalLink');
    await portal.scrollIntoViewIfNeeded();
    await portal.screenshot({path:'test-results/portal-link.png'});
    await expect(portal).toHaveCSS('display','flex');
  }
  await click('[data-tab=projects]');
  const list=page.locator('#projectList');
  await expect(list.locator('a[href="/work/sample-0"]')).toHaveCount(1);
  await expect(list.locator('.project-view-reason')).toHaveText(['Client only','Draft']);
  await list.scrollIntoViewIfNeeded();
  await list.locator('.project-drag-handle').first().hover();
  await list.screenshot({path:'test-results/projects-fix-'+width+'.png'});
  const centers=await list.locator('.project-item').first().evaluate(el=>[...el.querySelectorAll('.project-drag-handle,.project-select')].map(e=>{const b=e.getBoundingClientRect();return b.top+b.height/2}));
  expect(Math.abs(centers[0]-centers[1])).toBeLessThan(2);
  await click('[data-tab=seo]');
  const nav=page.locator('.seo-nav'),first=nav.locator('button').first();
  await first.hover();
  await nav.screenshot({path:'test-results/seo-nav-'+width+'.png'});
  expect((await first.boundingBox()).y-(await nav.boundingBox()).y).toBeGreaterThan(1);
});

for(const width of [390,820,1440])test('activity review and SEO findings '+width,async({page},info)=>{
  await page.setViewportSize({width,height:960});
  await dashboard(page);
  const now=new Date().toISOString();
  const click=selector=>page.locator(selector).first().evaluate(el=>el.click());
  const url='https://example.test/work/'+'sample-project-'.repeat(7);
  await page.route('**/api/admin/maintenance/activity',r=>r.fulfill({json:{activity:[
    {action:'SEO_SETTINGS_UPDATE',label:'Global SEO settings updated',createdAt:now},
    {action:'PASSWORD_RESET_REQUESTED',label:'Recovery email accepted by provider',createdAt:now},
    {action:'NEW_INQUIRY',label:'New quote request',createdAt:new Date(Date.now()-86400000).toISOString()}
  ]}}));
  await click('[data-tab=activity]');
  await expect(page.locator('#eventCount')).toHaveText('3 of 3 recent events');
  const box=async selector=>page.locator(selector).boundingBox();
  const refresh=await box('#activityReload'),field=await box(width===390?'#eventCategory':'#activitySearch');
  expect(Math.abs(refresh.y-field.y)).toBeLessThan(2);
  await page.locator('#activityFeed summary').first().click();
  await expect(page.locator('#activityFeed details[open] p')).toContainText('SEO_SETTINGS_UPDATE');
  await page.locator('#activityTab').screenshot({path:info.outputPath('activity.png')});
  await page.selectOption('#eventCategory','Security');
  await page.locator('#activityReload').click();
  await expect(page.locator('#eventCount')).toHaveText('1 of 3 recent events');
  await page.fill('#activitySearch','unrelated');
  await expect(page.locator('#activityFeed')).toContainText('No matching');
  await page.locator('#eventClear').click();
  await expect(page.locator('#activityFeed summary')).toHaveCount(3);
  await page.route('**/api/admin/seo/**',r=>r.fulfill({json:{
    settings:{siteName:'Example'},entity:{},included:{total:3},excluded:{projects:0,articles:0},
    redirects:[],sources:[],lastChecked:now,issues:[{message:'Review title length for clarity and preview usability.',severity:'WARNING',code:'TITLE_LENGTH',url}]
  }}));
  await click('[data-tab=seo]');
  await click('[data-seo-section=health]');
  await expect(page.locator('[data-seo-section=health]')).toHaveAttribute('aria-pressed','true');
  const finding=page.locator('.audit-finding').first();
  await expect(finding).toContainText('WARNING');
  expect(await finding.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBeTruthy();
  expect((await box('.audit-finding a')).width).toBeLessThan(150);
  expect((await box('.audit-finding>div')).width).toBeGreaterThan(width===390?180:240);
  await page.locator('[data-seo-pane=health]').screenshot({path:info.outputPath('health.png')});
});

for(const width of [390,1440])test('settings panels and shortcuts '+width,async({page},info)=>{
  await page.setViewportSize({width,height:840});
  await dashboard(page);
  const open=selector=>page.locator(selector).first().evaluate(el=>el.click());
  const capture=async (selector,name)=>{
    const target=page.locator(selector).first();
    await expect(target).toBeVisible();
    expect(await target.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(2);
    await target.screenshot({path:info.outputPath(name+'.png'),animations:'disabled'});
  };
  await page.route('**/maintenance/control-center',r=>r.fulfill({json:{flags:{},pageStudio:{},dependencies:{searchConsole:false,assistantProvider:true,errorMonitoring:true},assistant:{knowledge:''}}}));
  await open('[data-tab="control-center"]');
  await expect(page.getByText('Edit Ask MH',{exact:true})).toBeVisible();
  await capture('#dependencies','services');
  await page.getByText('Edit Ask MH',{exact:true}).click();
  await expect(page.locator('#assistantKnowledge')).toBeFocused();
  await open('[data-tab="brands"]');
  await expect(page.locator('.sample-gallery img')).toHaveCount(7);
  await capture('.sample-brands','brands');
  const badge=page.locator('#brandList .sample-brand-mark small').first();
  await expect(badge).toHaveText('DEMO');
  await expect(badge).toHaveCSS('white-space','nowrap');
  await expect(badge).toHaveCSS('width','54px');
  expect(await badge.evaluate(el=>el.scrollWidth<=el.clientWidth && el.offsetHeight<28)).toBe(true);
  await capture('#brandList .project-item','badge');
  await page.route('**/maintenance/activity',r=>r.fulfill({json:{activity:Array.from({length:50},(_,i)=>({action:'PROJECT_EDIT',label:'Entry '+i,createdAt:new Date().toISOString()}))}}));
  await open('[data-tab="maintenance"]');
  const tab=page.locator('[data-maintenance-tab="activity"]');
  await tab.hover();
  await expect(tab).toHaveCSS('transform','none');
  await tab.click();
  await expect(page.locator('#activityList li')).toHaveCount(50);
  const list=page.locator('#activityList ol');
  await list.focus();
  // Let focus scrolling and the panel entrance settle before measuring PageDown.
  await list.evaluate(async el=>{
    let last=NaN,stable=0;
    while(stable<8){
      await new Promise(requestAnimationFrame);
      const y=el.getBoundingClientRect().top;
      stable=y===last?stable+1:0;
      last=y;
    }
  });
  const top=await page.locator('#activityList input').evaluate(el=>el.getBoundingClientRect().top);
  await list.press('PageDown');
  await expect.poll(()=>list.evaluate(el=>el.scrollTop)).toBeGreaterThan(0);
  expect(await page.locator('#activityList input').evaluate(el=>el.getBoundingClientRect().top)).toBeCloseTo(top,0);
  await capture('#activityList','activity');
  await open('[data-maintenance-tab="inquiries"]');
  await capture('.inbox-entry','inquiry');
  await page.route('**/api/**',r=>r.fulfill({json:{settings:{},projects:[],testimonials:[],content:[],brands:[
    {name:'Sample',logoAsset:'/uploads/portfolio/1790966134276-drop.png'}
  ]}}));
  await page.goto('/index.html?brandPreview=1#brandSamples',{waitUntil:'domcontentloaded'});
  const mark=page.locator('#brandSamples .brand-logo img').first();
  await expect(mark).toBeVisible();
  await expect.poll(()=>mark.evaluate(img=>img.naturalWidth)).toBeGreaterThan(0);
  expect((await mark.boundingBox()).height).toBeGreaterThan(44);
  await page.locator('#brandSamples').screenshot({path:info.outputPath('public.png'),animations:'disabled'});
});
