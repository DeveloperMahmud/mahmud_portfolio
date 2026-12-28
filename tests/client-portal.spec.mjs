import {test,expect} from '@playwright/test';

const portalConfig={phase:'CLIENT_REVIEW',progress:72,summary:'Reviewing the final visual direction.',milestones:[
  {id:'brief',label:'Brief approved',status:'COMPLETE',targetDate:'2026-12-01',note:null},
  {id:'review',label:'Client review',status:'IN_PROGRESS',targetDate:'2026-12-20',note:'Feedback is open.'}
]};
const workspace={id:'workspace-1',title:'Private project',status:'OPEN',updatedAt:'2026-12-15T06:00:00.000Z',portalConfig,versions:[{id:'version-1',version:1,label:'Homepage',publicUrl:'/images/placeholder.webp',note:'First review',createdAt:'2026-12-15T06:00:00.000Z'}],comments:[],decisions:[],tokens:[]};

test('client portal presents a clear responsive review journey',async({page},info)=>{
  await page.route('**/api/public/reviews/session',route=>route.fulfill({json:{workspace,permissions:{canComment:true,canDecide:false},expiresAt:new Date(Date.now()+86400000).toISOString()}}));
  await page.goto('/creative-review.html#1234567890123456789012345678901234567890');
  await expect(page.getByRole('heading',{name:'Private project'})).toBeVisible();
  await expect(page.getByText('72% complete')).toBeVisible();
  await expect(page.getByText('Brief approved')).toBeVisible();
  await expect(page.getByText('You can comment on this version. Decisions are view-only.')).toBeVisible();
  await expect(page.getByText('No feedback has been added for this version yet.')).toBeVisible();
  await expect(page.getByRole('button',{name:'Open version 1: Homepage'})).toHaveAttribute('aria-current','true');
  await expect(page.locator('[data-history-count]')).toHaveText('0 entries');
  await page.screenshot({path:info.outputPath('public-journey.png'),fullPage:true});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth)).toBe(true);
});

test('client portal keeps a progress-only workspace useful',async({page})=>{
  const progressOnly={...workspace,versions:[],comments:[],decisions:[]};
  await page.route('**/api/public/reviews/workspace',route=>route.fulfill({json:{workspace:progressOnly,permissions:{canComment:true,canDecide:true},expiresAt:new Date(Date.now()+86400000).toISOString()}}));
  await page.goto('/creative-review.html');
  await expect(page.getByRole('heading',{name:'No review version published yet'})).toBeVisible();
  await expect(page.getByText('Review tools will appear when a version is ready.')).toBeVisible();
  await expect(page.locator('[data-asset-frame]')).toHaveClass(/is-unavailable/);
  await expect(page.locator('[data-comment]')).toBeHidden();
  await expect(page.locator('[data-decision]')).toBeHidden();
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

function reviewFixture(){
  const data=structuredClone(workspace);
  data.versions[0].publicUrl='/assets/demo-brand.svg';
  data.versions.unshift({...data.versions[0],id:'version-2',version:2,label:'Updated layout',publicUrl:'/assets/demo-web.svg'});
  data.comments=[{versionId:'version-1',authorName:'Reviewer',body:'Adjust the heading',createdAt:new Date().toISOString()}];
  return data;
}

test('review drafts stay on their version and expire with access',async({page},info)=>{
  const data=reviewFixture(),writes=[];
  let revoked=false;
  await page.route('**/api/public/reviews/**',route=>{
    if(revoked)return route.fulfill({status:401,json:{error:'Expired'}});
    if(route.request().method()==='GET')return route.fulfill({json:{workspace:data,permissions:{canComment:true,canDecide:true},expiresAt:new Date(Date.now()+86400000).toISOString()}});
    const payload=route.request().postDataJSON();
    writes.push(payload);
    return route.fulfill({status:201,json:{decision:{...payload,createdAt:new Date().toISOString()}}});
  });
  await page.goto('/creative-review.html');
  await page.fill('[name=body]','Version two draft');
  await page.selectOption('[name=decision]','APPROVED');
  await page.getByRole('button',{name:'Open version 1: Homepage'}).click();
  await expect(page.locator('[name=body]')).toHaveValue('');
  await expect(page.locator('[name=decision]')).toHaveValue('CHANGES_REQUESTED');
  await expect(page.locator('[data-history]')).toContainText('Adjust the heading');
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByRole('button',{name:'Open version 2: Updated layout'})).toHaveAttribute('aria-current','true');
  await expect(page.locator('[name=body]')).toHaveValue('Version two draft');
  await expect(page.locator('[name=decision]')).toHaveValue('APPROVED');
  await page.fill('[name=actorName]','Reviewer');
  page.once('dialog',d=>d.accept());
  await page.locator('[data-decision] button').click();
  await expect(page.locator('[data-review-state]')).toContainText('Approved');
  expect(writes).toEqual([expect.objectContaining({versionId:'version-2',decision:'APPROVED'})]);
  await page.locator('[data-workspace]').screenshot({path:info.outputPath('review.png')});
  await page.fill('[name=authorName]','Reviewer');
  revoked=true;
  await page.locator('[data-comment] button').click();
  await expect(page.locator('[data-workspace]')).toBeHidden();
  await expect(page.locator('[data-progress-panel]')).toBeHidden();
});

test('manager filters version history without losing progress edits',async({page},info)=>{
  const data=reviewFixture();
  data.decisions=[{versionId:'version-2',actorName:'Reviewer',decision:'APPROVED',note:'Looks good',createdAt:new Date().toISOString()}];
  await page.route('**/api/**',route=>{
    const path=new URL(route.request().url()).pathname;
    const json=path.endsWith('/me')?{user:{id:'admin',role:'ADMIN'}}:path.endsWith('/review-workspaces')?{workspaces:[data]}:path.endsWith('/workspace-1')?{workspace:data}:{media:[],projects:[]};
    return route.fulfill({json});
  });
  await page.goto('/client-portal-admin.html');
  await expect(page.locator('[data-feedback-list]')).toContainText('Latest decision · Approved');
  await page.route('**/api/admin/review-workspaces/workspace-1/history',r=>r.fulfill({json:{workspace:data}}));
  const download=page.waitForEvent('download');
  await page.locator('[data-export-feedback]').click();
  const file=await download;
  expect(file.suggestedFilename()).toBe('review-history-workspace-1.json');
  const {readFile}=await import('node:fs/promises');
  const history=JSON.parse(await readFile(await file.path(),'utf8'));
  expect(history.workspace.decisions[0].versionId).toBe('version-2');
  expect(history.workspace.comments[0].versionId).toBe('version-1');
  await page.locator('[data-review-log]').screenshot({path:info.outputPath('feedback.png')});
  await page.selectOption('[data-feedback-version]','version-1');
  await page.fill('[name=summary]','Unsaved progress');
  await page.locator('[data-refresh-feedback]').click();
  await expect(page.locator('[data-message]')).toContainText('Feedback refreshed');
  await expect(page.locator('[name=summary]')).toHaveValue('Unsaved progress');
  await expect(page.locator('[data-feedback-list]')).toContainText('Adjust the heading');
  await expect(page.locator('[data-feedback-list]')).not.toContainText('Looks good');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
});
