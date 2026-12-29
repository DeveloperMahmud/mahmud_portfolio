import {expect,test} from '@playwright/test';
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
