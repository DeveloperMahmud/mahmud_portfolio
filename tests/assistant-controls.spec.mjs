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
  await page.fill('#assistantTokens','256');
  await page.fill('#assistantInstructions','Prefer service links when relevant.');
  await page.click('#controlSave');
  await expect.poll(()=>saved?.assistant).toEqual({enabled:true,model:'gemini-test_model.1',tone:'CONCISE',instructions:'Prefer service links when relevant.',maxOutputTokens:256});
});

test('Ask MH cannot be enabled when the provider is missing',async({page})=>{
  await page.route('**/api/admin/maintenance/control-center',route=>route.fulfill({json:{dependencies:{assistantProvider:false},flags:{},pageStudio:{},defaults:{},assistant:{enabled:true}}}));
  await page.route('**/fixture',route=>route.fulfill({contentType:'text/html',body:'<aside class="admin-sidebar"><button data-tab="homepage"></button></aside><div id="accountTab"></div><script>window.openAdminTab=()=>{}</script><script src="/admin-system-controls.js"></script>'}));
  await page.goto('/fixture');
  await page.evaluate(()=>window.loadControlCenter());
  await expect(page.locator('#assistantEnabled')).toBeDisabled();
  await expect(page.locator('#assistantEnabled')).toBeChecked();
  await expect(page.locator('#assistantControls')).toContainText('not configured');
});
