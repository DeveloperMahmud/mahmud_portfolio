import {expect,test} from '@playwright/test';
import {readFile} from 'node:fs/promises';

const source=await readFile(new URL('../src/lib/page-studio.ts',import.meta.url),'utf8');
const registeredWidgets=[...source.match(/PAGE_STUDIO_WIDGETS=\[([^\]]+)]/s)?.[1].matchAll(/'([A-Z_]+)'/g)||[]].map(match=>match[1]);
const menuSet={id:'roundtrip-menu',name:'Round-trip menu',items:[{id:'home',label:'Home',url:'/'}]};
const initialUpdatedAt='2026-12-23T10:00:00.000Z';

function fixturePage(blocks=[]){
  return {
    id:'roundtrip-page',title:'Page Studio round-trip',slug:'studio-roundtrip',path:'/pages/studio-roundtrip',
    status:'DRAFT',visibility:'PRIVATE',templateKey:'blank',blocks,hideNavigation:false,seoTitle:'',
    seoDescription:'',ogImage:'',noIndex:true,noFollow:true,includeSitemap:false,scheduledAt:null,
    updatedAt:initialUpdatedAt,taxonomy:[]
  };
}

function bootstrap(page){
  return {
    systemEnabled:true,schemaVersion:3,
    widgetRegistry:registeredWidgets.map(type=>({
      type,version:1,group:['IMAGE','GALLERY','VIDEO'].includes(type)?'MEDIA':'ROUNDTRIP',
      label:type.replaceAll('_',' '),description:type+' round-trip widget'
    })),
    config:{cmsEnabled:true,publicEnabled:false,customPathsEnabled:false,maxRevisions:25,maxBlocks:120,freeTierMode:true,maxUploadBytes:4_000_000,remoteCacheMinutes:30},
    permissions:{editContent:true,manageGlobalControls:true},pages:[page],templates:[],reusableBlocks:[],
    taxonomy:[],navigationPresets:[menuSet],embedSources:[],media:[],
    dynamic:{
      projects:[],content:[],brands:[],testimonials:[],
      creativeTools:{catalog:[],references:[]},
      settings:{menuSets:[menuSet],siteName:'Round-trip QA',socialLinks:[],coreSkills:[],skills:[]}
    },
    usage:{mediaAssets:0,mediaBytes:0,configuredMediaQuota:1_073_741_824},
    limits:{blobWritesOnPageSave:0,mediaCopiedOnDuplicate:false}
  };
}

function collectRuntimeFailures(page){
  const failures=[];
  page.on('pageerror',error=>failures.push('pageerror: '+error.message));
  page.on('console',message=>{
    if(message.type()==='error'&&!/Failed to load resource|ERR_BLOCKED_BY_CLIENT/.test(message.text()))failures.push('console: '+message.text());
  });
  return failures;
}

async function expectFrameFits(frame,context){
  const dimensions=await frame.locator('body').evaluate(body=>({
    viewport:document.documentElement.clientWidth,
    document:document.documentElement.scrollWidth,
    body:body.scrollWidth
  }));
  expect(dimensions.document,context+' document overflow').toBeLessThanOrEqual(dimensions.viewport+1);
  expect(dimensions.body,context+' body overflow').toBeLessThanOrEqual(dimensions.viewport+1);
}

test('all Page Studio widgets survive a draft save and reload round trip',async({page})=>{
  test.setTimeout(120_000);
  const failures=collectRuntimeFailures(page);
  let savedPage=fixturePage();
  let patchCount=0;

  await page.route('**/api/admin/page-studio/**',async route=>{
    const request=route.request(),url=new URL(request.url());
    if(url.pathname.endsWith('/bootstrap')){
      await route.fulfill({json:bootstrap(structuredClone(savedPage))});
      return;
    }
    if(request.method()==='PATCH'&&url.pathname.endsWith('/pages/roundtrip-page')){
      const payload=request.postDataJSON();
      patchCount++;
      savedPage={...savedPage,...structuredClone(payload),updatedAt:'2026-12-23T10:00:0'+patchCount+'.000Z',taxonomy:[]};
      await route.fulfill({json:{page:structuredClone(savedPage)}});
      return;
    }
    await route.fulfill({json:{}});
  });

  await page.setViewportSize({width:1440,height:900});
  await page.goto('/page-studio.html',{waitUntil:'domcontentloaded'});
  await expect(page.locator('#studioDisabled')).toBeHidden();
  await expect(page.locator('#widgetLibrary [data-widget-type]')).toHaveCount(registeredWidgets.length);

  for(const type of registeredWidgets){
    await page.locator('#widgetLibrary [data-widget-type="'+type+'"]').click();
    if(type==='FEATURED_PROJECT_SLIDER'||type==='JOURNAL_CAROUSEL')await page.locator('[data-block-data="auto"]').selectOption('false');
    if(type==='SERVICE_CARDS')await page.locator('[data-block-data="columns"]').selectOption('4');
    if(type==='FLOATING_MOCKUP'){
      await page.locator('[data-motion="effect"]').selectOption('RISE');
      await page.locator('[data-motion="duration"]').fill('900');
      await page.locator('[data-motion="duration"]').press('Tab');
    }
    if(type==='NAVIGATION'){
      const menu=page.locator('[data-block-menu-set]');
      if(await menu.count())await menu.selectOption(menuSet.id);
    }
    await page.locator('#deselectBlock').click();
  }

  const frame=page.frameLocator('#studioCanvas');
  await expect(frame.locator('#pageStudioRoot [data-widget]')).toHaveCount(registeredWidgets.length);
  const beforeSave=await frame.locator('#pageStudioRoot [data-widget]').evaluateAll(nodes=>nodes.map(node=>node.getAttribute('data-widget')));
  expect([...new Set(beforeSave)].sort()).toEqual([...registeredWidgets].sort());

  await frame.locator('[data-widget="HEADING"]').click();
  const heading=page.locator('[data-block-data="text"]');
  await expect(heading).toBeVisible();
  await heading.fill('Round-trip heading retained');
  await page.locator('#studioSave').click();
  await expect(page.locator('#studioSaveState')).toHaveText('SAVED');
  expect(patchCount).toBeGreaterThanOrEqual(1);
  const {tsImport}=await import('tsx/esm/api');
  const {studioBlocksSchema}=await tsImport('../src/lib/page-studio.ts',import.meta.url);
  const validation=studioBlocksSchema.safeParse(savedPage.blocks);
  expect(validation.success,JSON.stringify(validation.error?.issues)).toBe(true);
  expect(savedPage.blocks).toHaveLength(registeredWidgets.length);
  for(const type of ['FEATURED_PROJECT_SLIDER','JOURNAL_CAROUSEL']){
    expect(savedPage.blocks.find(block=>block.type===type).data.auto).toBe('false');
  }
  expect(savedPage.blocks.find(block=>block.type==='SERVICE_CARDS').data.columns).toBe(4);
  expect(savedPage.blocks.find(block=>block.type==='FLOATING_MOCKUP').motion).toMatchObject({enabled:true,effect:'RISE',duration:900});
  expect(savedPage.blocks.find(block=>block.type==='HEADING')?.data?.text).toBe('Round-trip heading retained');

  await page.reload({waitUntil:'domcontentloaded'});
  await expect(page.locator('#studioDisabled')).toBeHidden();
  await expect(frame.locator('#pageStudioRoot [data-widget]')).toHaveCount(registeredWidgets.length);
  await expect(frame.locator('[data-widget="HEADING"]')).toContainText('Round-trip heading retained');
  const afterReload=await frame.locator('#pageStudioRoot [data-widget]').evaluateAll(nodes=>nodes.map(node=>node.getAttribute('data-widget')));
  expect(afterReload).toEqual(beforeSave);

  for(const device of ['desktop','tablet','mobile']){
    await page.locator('button[data-device="'+device+'"]').click();
    await expect(page.locator('#canvasViewport')).toHaveAttribute('data-device',device);
    await expectFrameFits(frame,device+' round-trip preview');
  }

  expect(failures).toEqual([]);
});
