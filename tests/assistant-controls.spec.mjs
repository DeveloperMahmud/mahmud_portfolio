import {expect,test} from '@playwright/test';

test('Ask MH controls round-trip bounded non-secret settings',async({page})=>{
  let saved;
  await page.route('**/api/admin/maintenance/control-center',async route=>{
    if(route.request().method()==='PATCH'){
      saved=route.request().postDataJSON();
      return route.fulfill({json:saved});
    }
    return route.fulfill({json:{
      dependencies:{assistantProvider:true},flags:{},pageStudio:{},defaults:{},
      assistant:{enabled:true,model:'',tone:'WARM',instructions:'',maxOutputTokens:320}
    }});
  });
  await page.route('**/fixture',route=>route.fulfill({contentType:'text/html',body:'<aside class="admin-sidebar"><button data-tab="homepage"></button></aside><div id="accountTab"></div><script>window.openAdminTab=()=>{}</script><script src="/admin-system-controls.js"></script>'}));
  await page.goto('/fixture');
  await page.evaluate(()=>window.loadControlCenter());
  await expect(page.locator('#assistantControls')).toBeVisible();
  await expect(page.locator('#assistantEnabled')).toBeChecked();
  await expect(page.locator('#assistantControls input')).not.toHaveCount(0);
  await expect(page.locator('#assistantControls')).not.toContainText('API KEY');
  await page.fill('#assistantModel','gemini-test_model.1');
  await page.selectOption('#assistantTone','CONCISE');
  await page.fill('#assistantTokens','256');await page.fill('#assistantKnowledge','Public FAQ');await page.fill('#assistantWords','85');
  await page.fill('#assistantInstructions','Prefer service links when relevant.');
  await page.click('#controlSave');
  await expect.poll(()=>saved?.assistant).toEqual({dailyLimit:100,library:[],knowledge:'Public FAQ',answerWords:85,enabled:true,model:'gemini-test_model.1',tone:'CONCISE',instructions:'Prefer service links when relevant.',maxOutputTokens:256});
});

test('Ask MH cannot be enabled when the provider is missing',async({page})=>{
  await page.route('**/api/admin/maintenance/control-center',route=>route.fulfill({json:{dependencies:{assistantProvider:false},flags:{},pageStudio:{},defaults:{},assistant:{enabled:true}}}));
  await page.route('**/fixture',route=>route.fulfill({contentType:'text/html',body:'<aside class="admin-sidebar"><button data-tab="homepage"></button></aside><div id="accountTab"></div><script>window.openAdminTab=()=>{}</script><script src="/admin-system-controls.js"></script>'}));
  await page.goto('/fixture');
  await page.evaluate(()=>window.loadControlCenter());
  await expect(page.locator('#assistantEnabled')).toHaveCount(0);
  await expect(page.locator('#assistantControls')).toContainText('Saved preference: On');
  await expect(page.locator('#assistantControls')).toContainText('not configured');
  for(const path of ['styles','typography-system','admin-system-controls','admin-ui-polish']){
    await page.addStyleTag({url:'/'+path+'.css'});
  }
  const panel=page.locator('#assistantControls');
  for(const width of [390,820,1440]){
    await page.setViewportSize({width,height:900});
    expect(await panel.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
    await panel.screenshot({path:`test-results/assistant-${width}.png`});
  }
  const request=page.waitForRequest(req=>req.method()==='PATCH');
  await page.click('#controlSave');
  expect((await request).postDataJSON().assistant.enabled).toBe(true);
});

test('a restricted response does not fabricate assistant settings',async({page})=>{
  await page.route('**/api/admin/maintenance/control-center',route=>route.fulfill({json:{dependencies:{assistantProvider:true},flags:{},pageStudio:{},defaults:{}}}));
  await page.route('**/fixture',route=>route.fulfill({contentType:'text/html',body:'<aside class="admin-sidebar"><button data-tab="homepage"></button></aside><div id="accountTab"></div><script>window.openAdminTab=()=>{}</script><script src="/admin-system-controls.js"></script>'}));
  await page.goto('/fixture');
  await page.evaluate(()=>window.loadControlCenter());
  await expect(page.locator('#featureFlags .control-card').first()).toBeVisible();
  await expect(page.locator('#assistantControls')).toHaveCount(0);
});
for(const width of [390,1440])test('CMS recovery at '+width,async({page})=>{
  await page.setViewportSize({width,height:900});
  const failures=[];
  page.on('pageerror',error=>failures.push(error.message));
  const token='a'.repeat(43);
  let submitted;
  await page.route('**/api/**',route=>{
    const url=route.request().url();
    if(url.endsWith('/forgot-password'))return route.fulfill({status:202,json:{message:'Check inbox'}});
    if(url.endsWith('/reset-password')){
      submitted=route.request().postDataJSON();
      return route.fulfill({json:{message:'Password updated'}});
    }
    return route.fulfill({status:401,json:{error:'Unauthorized'}});
  });
  await page.goto('/admin.html');
  await expect(page.locator('#loginEmail')).toBeVisible();
  await page.screenshot({path:'test-results/login-'+width+'.png'});
  await page.locator('#showRecovery').click();
  await page.locator('#recoveryEmail').fill('qa@example.com');
  await page.locator('#recoveryForm [type=submit]').click();
  await expect(page.locator('#recoveryMsg')).toContainText('Check inbox');
  await page.goto('/admin.html?fixture=reset#reset='+token);
  await expect(page.locator('#resetPassword')).toBeVisible();
  expect(page.url()).not.toContain(token);
  await page.locator('#resetPassword').fill('Fixture-Only-001');
  await page.locator('#resetPasswordConfirm').fill('Fixture-Only-002');
  await page.locator('#resetPasswordForm [type=submit]').click();
  await expect(page.locator('#resetPasswordMsg')).toContainText('do not match');
  expect(submitted).toBeUndefined();
  await page.locator('#resetPasswordConfirm').fill('Fixture-Only-001');
  await page.locator('#resetPasswordForm [type=submit]').click();
  await expect(page.locator('#loginMsg')).toContainText('Password updated');
  expect(submitted.token).toBe(token);
  expect(failures).toEqual([]);
});

test('CV extraction stays local, facts are disabled until reviewed, unresolved turns can become drafts',async({page})=>{
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/api/admin/maintenance/control-center',r=>r.fulfill({json:{dependencies:{assistantProvider:true},flags:{},pageStudio:{},defaults:{},assistant:{enabled:true,tone:'WARM',instructions:'',model:'',maxOutputTokens:320}}}));
  await page.route('**/api/admin/maintenance/assistant-insights',r=>r.fulfill({json:{used:12,results:{ANSWERED:10},leads:1,unresolved:1,keys:[{configured:true},{configured:false}],turns:[{question:'<b>Logo?</b>',answer:'',thread:'abcdef0123',createdAt:new Date(),unresolved:true}]}}));
  await page.route('**/fixture',r=>r.fulfill({contentType:'text/html',body:'<aside class="admin-sidebar"><button data-tab="homepage"></button></aside><div id="accountTab"></div><script>window.openAdminTab=()=>{}</script><script src="/admin-system-controls.js"></script>'}));
  await page.goto('/fixture');
  await page.evaluate(()=>window.loadControlCenter());
  await expect(page.locator('.mh-turns b')).toHaveCount(0);
  await page.locator('.mh-turns summary').click();
  await page.getByText('Draft FAQ').click();
  await expect(page.locator('#mhEntries [data-title]')).toHaveValue('<b>Logo?</b>');
  const search=page.getByLabel('Search topics and answers');
  await search.fill('other subject');
  await expect(page.locator('#mhEntries details')).toBeHidden();
  await search.fill('logo');
  await expect(page.locator('#mhEntries details')).toBeVisible();
  await page.getByText('Remove entry').click();
  const cv=await page.context().newPage();
  await cv.setContent('<p>Portfolio design experience</p>');
  const buffer=await cv.pdf();await cv.close();
  await page.locator('[data-file]').setInputFiles({name:'cv.pdf',mimeType:'application/pdf',buffer});
  await expect(page.locator('#mhEntries textarea')).toHaveValue(/Portfolio design experience/);
  await expect(page.locator('#mhEntries input[type=checkbox]')).not.toBeChecked();
  expect(errors).toEqual([]);
});

for(const width of [390,820,1440])test('review-first drafting, lead classification, image and token costs '+width,async({page},info)=>{
  const sent=[],errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.setViewportSize({width,height:900});
  await page.route('**/fixture',r=>r.fulfill({contentType:'text/html',body:'<link href="/admin-ai-assist.css" rel="stylesheet"><body style="background:#0c110b;color:white;max-width:780px;margin:auto;font-family:Arial" class="cms-workspace-active" data-cms-role="ADMIN"><form id="projectForm"><textarea id="description"></textarea><textarea id="seoDescription"></textarea><textarea id="challenge">Create a visual identity for a studio.</textarea></form><div id="mediaDetail"><label>Alt text<input id="mediaAlt"></label></div><div id="leadDetail"><div class="lead-contact-strip"></div><select id="leadEditPriority"><option>NORMAL</option><option>HIGH</option></select><input id="leadEditTags" value="existing"></div><div id="meter"></div><script src="/admin-ai-assist.js"></script>'}));
  await page.route('**/api/admin/ai-content/**',r=>{
    if(r.request().method()==='GET')return r.fulfill({json:{configured:true}});
    const body=r.request().postDataJSON();sent.push(body);
    return r.fulfill({json:body.task==='CLASSIFY'?{classification:{topic:'WEB',priority:'HIGH'}}:{suggestion:'Approved sample',disclosure:'Review'}});
  });
  await page.goto('/fixture');
  await page.evaluate(()=>{
    window.mountImageAssist({mimeType:'image/png',url:'/assets/home-hero-default.png'},document.querySelector('#mediaDetail'));
    window.mountInquiryAssist({message:'Can you create a website? Call +880123456789 or test@example.org'});
    window.renderAiMeter(document.querySelector('#meter'),{models:[{model:'Example',input:1000,output:500,cms:1,calls:2}],unmetered:0});
  });
  await page.selectOption('[data-ai-source]','challenge');
  await page.selectOption('[data-ai-task]','PROJECT_DESCRIPTION');
  await page.check('[data-ai-consent]');
  await page.click('[data-ai-generate]');
  await expect(page.locator('#description')).toHaveValue('');
  await page.click('[data-ai-apply]');
  await expect(page.locator('#description')).toHaveValue('Approved sample');
  await expect(page.locator('#challenge')).toHaveValue(/visual identity/);
  await expect(page.locator('.cms-ai-review')).toBeHidden();
  await page.selectOption('[data-ai-task]','WRITE_SEO_DESCRIPTION');
  await page.check('[data-ai-consent]');
  await page.click('[data-ai-generate]');
  await page.click('[data-ai-apply]');
  await expect(page.locator('#seoDescription')).toHaveValue('Approved sample');
  await expect(page.locator('#challenge')).toHaveValue(/visual identity/);
  for(const selector of ['#mediaDetail','#leadDetail']){
    const panel=page.locator(selector);
    await panel.locator('summary').click();
    await panel.locator('input[type=checkbox]').check();
    await panel.locator('[data-request]').click();
    await expect(panel.locator('[data-review]')).toBeVisible();
    await panel.locator('[data-review] button').click();
  }
  expect(sent[2].image.startsWith('/9j/')).toBeTruthy();
  expect(sent[3].sourceText).not.toMatch(/880|example/);
  await expect(page.locator('#mediaAlt')).toHaveValue('Approved sample');
  await expect(page.locator('#leadEditTags')).toHaveValue('existing, topic:web');
  await expect(page.locator('#leadEditPriority')).toHaveValue('HIGH');
  await page.locator('#meter input').first().fill('1');
  await page.locator('#meter input').last().fill('2');
  await expect(page.locator('#meter output')).toContainText('0.002000');
  await page.screenshot({path:info.outputPath('ai.png'),fullPage:true});
  expect(errors).toEqual([]);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
});

test('public recommendations link only to internal case studies and articles',async({page,baseURL})=>{
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.origin!==baseURL)return route.abort();
    if(url.pathname==='/assistant-test')return route.fulfill({contentType:'text/html',body:'<body><script src="/ai-assistant.js"></script></body>'});
    if(url.pathname==='/api/public/assistant')return route.fulfill({json:{answer:'Explore these',links:[
      {title:'Brush & tools',path:'/work/brush'},{title:'How to choose',path:'/journal/choose'},{title:'Untrusted',path:'https://example.org'}]}});
    return route.continue();
  });
  await page.goto('/assistant-test');
  await page.locator('.ai-assistant-launcher').click();
  await page.locator('#aiAssistantInput').fill('What kind of brush?');
  await page.locator('#aiAssistantInput').press('Enter');
  await expect(page.locator('.ai-assistant-message a')).toHaveCount(2);
  await expect(page.locator('.ai-assistant-message a').first()).toHaveAttribute('href','/work/brush');
});
