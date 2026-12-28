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
  await page.getByText('Remove entry').click();
  const cv=await page.context().newPage();
  await cv.setContent('<p>Portfolio design experience</p>');
  const buffer=await cv.pdf();await cv.close();
  await page.locator('[data-file]').setInputFiles({name:'cv.pdf',mimeType:'application/pdf',buffer});
  await expect(page.locator('#mhEntries textarea')).toHaveValue(/Portfolio design experience/);
  await expect(page.locator('#mhEntries input[type=checkbox]')).not.toBeChecked();
  expect(errors).toEqual([]);
});
