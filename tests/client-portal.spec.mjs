import {test,expect} from '@playwright/test';

const portalConfig={phase:'CLIENT_REVIEW',progress:72,summary:'Reviewing the final visual direction.',milestones:[
  {id:'brief',label:'Brief approved',status:'COMPLETE',targetDate:'2026-12-01',note:null},
  {id:'review',label:'Client review',status:'IN_PROGRESS',targetDate:'2026-12-20',note:'Feedback is open.'}
]};
const workspace={id:'workspace-1',title:'Private project',status:'OPEN',updatedAt:'2026-12-15T06:00:00.000Z',portalConfig,versions:[{id:'version-1',version:1,label:'Homepage',publicUrl:'/images/placeholder.webp',note:'First review',createdAt:'2026-12-15T06:00:00.000Z'}],comments:[],decisions:[],tokens:[]};

test('client portal renders progress without horizontal overflow',async({page})=>{
  await page.route('**/api/public/reviews/session',route=>route.fulfill({json:{workspace,permissions:{canComment:true,canDecide:false},expiresAt:'2026-12-22T06:00:00.000Z'}}));
  await page.goto('/creative-review.html#1234567890123456789012345678901234567890');
  await expect(page.getByRole('heading',{name:'Private project'})).toBeVisible();
  await expect(page.getByText('72% complete')).toBeVisible();
  await expect(page.getByText('Brief approved')).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth)).toBe(true);
});

test('CMS portal manager renders real endpoint data responsively',async({page})=>{
  await page.route(/\/api\/auth\/me$/,route=>route.fulfill({json:{user:{id:'admin'}}}));
  await page.route(/\/api\/admin\/review-workspaces$/,route=>route.fulfill({json:{workspaces:[workspace]}}));
  await page.route(/\/api\/admin\/review-workspaces\/workspace-1$/,route=>route.fulfill({json:{workspace}}));
  await page.route(/\/api\/admin\/projects$/,route=>route.fulfill({json:{projects:[]}}));
  await page.route(/\/api\/admin\/media\?/,route=>route.fulfill({json:{media:[]}}));
  await page.goto('/client-portal-admin.html');
  await expect(page.getByRole('heading',{name:'Portal manager.'})).toBeVisible();
  await expect(page.getByRole('heading',{name:'Client-visible progress'})).toBeVisible();
  await expect(page.locator('textarea[name=summary]')).toHaveValue('Reviewing the final visual direction.');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth)).toBe(true);
});
