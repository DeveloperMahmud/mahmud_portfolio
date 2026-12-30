import {expect,test} from '@playwright/test';
for(const panel of ['account','operations'])test('deep link waits for a signed-in session '+panel,async({page})=>{
  await page.setViewportSize({width:panel==='account'?390:1440,height:844});
  const early=[];
  let signedIn=false;
  const expiry=new Date(Date.now()+8*3600000).toISOString();
  await page.route('**/api/**',route=>{
    const path=new URL(route.request().url()).pathname;
    if(path==='/api/auth/me')return signedIn
      ?route.fulfill({json:{user:{id:'local',role:'ADMIN'},sessionExpiresAt:expiry}})
      :route.fulfill({status:401,json:{}});
    if(!signedIn&&/^\/api\/(admin\/operations|auth\/security)/.test(path))early.push(path);
    return route.fulfill({json:{settings:{},projects:[],brands:[],content:[],checkedAt:new Date().toISOString(),checks:[],incidents:[],sessions:[],activity:{counts:{},recent:[]}}});
  });
  await page.goto('/admin.html#admin-'+panel);
  await expect(page.locator('#loginForm')).toBeVisible();
  expect(early).toEqual([]);
  signedIn=true;
  await page.reload();
  await expect(page.locator('#'+panel+'Tab')).toBeVisible();
  await expect(page.getByText(/CMS data could not be loaded|Authentication required|Invalid Date/)).toHaveCount(0);
  await page.screenshot({path:'test-results/deep-'+panel+'.png'});
  if(panel==='account'){
    const local=await page.evaluate(date=>new Date(date).toLocaleString(),expiry);
    await expect(page.locator('#accountSessionExpiry')).toHaveText('Expires by '+local);
  }
});
test('restore verification requires a password and cancellation discards it',async({page})=>{
  await page.route('**/api/**',route=>route.fulfill({status:401,json:{}}));
  await page.goto('/admin.html');
  const open=()=>page.evaluate(()=>{window.confirmation=window.AdminAuth.confirmRestore()});
  await open();
  const dialog=page.getByRole('dialog',{name:'Confirm backup restore'});
  await dialog.getByText('Confirm restore',{exact:true}).click();
  await expect(dialog).toBeVisible();
  await dialog.locator('input').fill('discard-me');
  await dialog.getByText('Cancel').click();
  await expect(dialog).toHaveCount(0);
  expect(await page.evaluate(async()=>Boolean(await window.confirmation))).toBe(false);
  await open();
  await expect(dialog.locator('input')).toHaveValue('');
  await dialog.locator('input').fill('fixture-only');
  await dialog.getByText('Confirm restore',{exact:true}).click();
  expect(await page.evaluate(()=>window.confirmation)).toBe('fixture-only');
  await expect(dialog).toHaveCount(0);
});
for(const width of [360,1440])test('explicit session duration and email code '+width,async({page},info)=>{
  await page.setViewportSize({width,height:800});
  let login;
  await page.route('**/api/**',route=>{
    if(route.request().url().endsWith('/auth/login')){
      login=route.request().postDataJSON();
      return route.fulfill({status:202,json:{twoFactorRequired:true,method:'email',challenge:'fixture'}});
    }
    return route.fulfill({status:401,json:{}});
  });
  await page.goto('/admin.html');
  await expect(page.locator('#keepSignedIn')).not.toBeChecked();
  await page.locator('#loginPanel').screenshot({path:info.outputPath('login.png')});
  await page.locator('#loginEmail').fill('editor@example.invalid');
  await page.locator('#loginPassword').fill('Local-test-only');
  if(width===1440)await page.locator('#keepSignedIn').check();
  await page.locator('#loginForm [type=submit]').click();
  await expect(page.locator('#mfaForm')).toContainText('account email');
  expect(login.keepSignedIn).toBe(width===1440);
  await expect(page.locator('#loginPassword')).toHaveValue('');
  await page.locator('#cancelMfa').click();
  await expect(page.locator('#loginForm')).toBeVisible();
});
test('session locks on inactivity, resumes only for the original user and ignores synthetic input',async({page})=>{
  let owner='a',pings=0;
  await page.clock.install();
  await page.route('**/api/auth/me',route=>route.fulfill({json:{user:{id:owner},idleExpiresAt:new Date(Date.now()+1800000).toISOString()}}));
  await page.route('**/api/auth/activity',route=>{pings++;return route.fulfill({status:204})});
  await page.route('**/fixture-session',route=>route.fulfill({contentType:'text/html',body:'<button>Write</button><script src="/admin-session.js"></script>'}));
  await page.goto('/fixture-session');
  await page.locator('button').dispatchEvent('keydown');
  expect(pings).toBe(0);
  await page.getByText('Write').click();
  await expect.poll(()=>pings).toBe(1);
  owner='b';
  await page.clock.fastForward(1801000);
  await expect(page.getByRole('dialog')).toContainText('different account');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeVisible();
  owner='a';
  await page.clock.setSystemTime(new Date());
  await page.getByText('Check sign-in').click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});
test('login advances to authenticator challenge without exposing challenge in URL',async({page})=>{
  const payloads=[];
  await page.route('**/api/auth/login',async route=>{const payload=route.request().postDataJSON();payloads.push(payload);if(payloads.length===1)return route.fulfill({status:202,json:{twoFactorRequired:true,challenge:'fixture-signed-challenge'}});return route.fulfill({status:401,json:{error:'Fixture stopped before a real session was created.'}})});
  await page.goto('/admin.html');await page.locator('#loginEmail').fill('owner@example.com');await page.locator('#loginPassword').fill('Fixture-password-only');await page.locator('#loginForm [type=submit]').click();
  await expect(page.locator('#mfaForm')).toBeVisible();await expect(page.locator('#loginForm')).toBeHidden();expect(page.url()).not.toContain('fixture-signed-challenge');
  await page.locator('#mfaCode').fill('123456');await page.locator('#mfaForm [type=submit]').click();await expect(page.locator('#mfaMsg')).toContainText('Fixture stopped');expect(payloads[1]).toEqual({challenge:'fixture-signed-challenge',code:'123456'});
});

for(const width of [390,1440])test('Account security center '+width,async({page})=>{
  await page.setViewportSize({width,height:844});
  await page.route('**/api/auth/security',route=>route.fulfill({json:{activity:{counts:{LOGIN_FAILED:4,LOGIN_LOCKED:1,LOGIN_NEW_DEVICE:1},recent:[{action:"LOGIN_LOCKED",createdAt:new Date().toISOString()}]},twoFactorEnabled:false,recoveryCodesRemaining:0,currentSessionId:'current',sessions:[{id:'current',deviceLabel:'Chrome · Windows',createdAt:'2026-12-27T12:00:00.000Z',lastSeenAt:'2026-12-27T12:05:00.000Z',expiresAt:'2027-01-03T12:00:00.000Z'}]}}));
  await page.route('**/fixture-security',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><link rel="stylesheet" href="/styles.css"><link rel="stylesheet" href="/admin-security-center.css"><style>.hidden{display:none!important}.panel{padding:20px}.settings-badge{color:#c6ff4c}</style><main id="accountTab"></main><script src="/admin-security-center.js"></script>'}));
  await page.goto('/fixture-security');
  await expect(page.getByRole('heading',{name:'Sign-in protection.'})).toBeVisible();
  await expect(page.getByText('Chrome · Windows')).toBeVisible();
  await expect(page.getByRole('button',{name:'SET UP 2FA'})).toBeVisible();
  await expect(page.getByText(/Repeated failed/)).toBeVisible();
  await expect(page.locator('.access-stats strong').nth(2)).toHaveText('5');
  await page.locator('#accountActivity summary').click();
  await expect(page.getByText('Temporary lock triggered')).toBeVisible();
  expect(await page.locator('#accountActivity').evaluate(el=>el.scrollWidth<=el.clientWidth)).toBeTruthy();
  await page.screenshot({path:'test-results/admin-security-'+width+'.png',fullPage:true});
});
