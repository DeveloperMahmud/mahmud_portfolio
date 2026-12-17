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
  await expect(page.locator('.milestone label')).toHaveCount(8);
  await expect(page.locator('[data-share]')).toBeHidden();
  await expect(page.getByText('No private access link has been issued.')).toBeVisible();
  await expect(page.locator('[data-count]')).toHaveText('1 total');
  await page.fill('[data-search]','no result');
  await expect(page.locator('[data-count]')).toHaveText('0 of 1');
  await page.fill('[data-search]','Private');
  await page.selectOption('[data-filter]','OPEN');
  await expect(page.locator('[data-count]')).toHaveText('1 of 1');
  await page.locator('.portal-help summary').click();
  await page.screenshot({path:test.info().outputPath('manager.png')});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth)).toBe(true);
});

test('portal manager clears a previous share URL when another workspace is selected',async({page})=>{
  const second={...workspace,id:'workspace-2',title:'Second project',portalConfig:{...portalConfig,progress:20},versions:[]};
  await page.route(new RegExp('/api/auth/me$'),route=>route.fulfill({json:{user:{id:'admin'}}}));
  await page.route(new RegExp('/api/admin/review-workspaces$'),route=>route.fulfill({json:{workspaces:[workspace,second]}}));
  await page.route(new RegExp('/api/admin/review-workspaces/workspace-(1|2)$'),route=>route.fulfill({json:{workspace:route.request().url().endsWith('2')?second:workspace}}));
  await page.route(new RegExp('/api/admin/review-workspaces/workspace-1/tokens$'),route=>route.fulfill({json:{shareUrl:'https://example.test/private'}}));
  await page.route(new RegExp('/api/admin/projects$'),route=>route.fulfill({json:{projects:[]}}));
  await page.route(new RegExp('/api/admin/media\\?'),route=>route.fulfill({json:{media:[]}}));
  await page.goto('/client-portal-admin.html');
  await page.getByRole('button',{name:'Create access link'}).click();
  await expect(page.locator('[data-share]')).toContainText('/private');
  await page.getByRole('button',{name:'Second project'}).click();
  await expect(page.locator('[data-share]')).toBeHidden();
  await expect(page.locator('input,textarea,select,button').first()).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth)).toBe(true);
});

test('moderators can manage progress without requesting restricted media',async({page})=>{
  let media=false;
  await page.route('**/api/**',route=>{
    const path=new URL(route.request().url()).pathname;
    if(path.endsWith('/media'))media=true;
    const data=path.endsWith('/me')?{user:{role:'MODERATOR'}}:path.endsWith('/review-workspaces')?{workspaces:[workspace]}:path.endsWith('/workspace-1')?{workspace}:{projects:[]};
    return route.fulfill({json:data});
  });
  await page.goto('/client-portal-admin.html');
  await expect(page.getByRole('button',{name:'Save progress'})).toBeEnabled();
  await expect(page.locator('[data-version]')).toBeHidden();
  expect(media).toBe(false);
});
