// Run only on a freshly migrated disposable loopback database. Leaves fixtures for inspection.
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {once} from 'node:events';

const url=new URL(process.env.TEST_DATABASE_URL||'about:blank');
assert(url.protocol==='postgresql:'&&url.hostname==='127.0.0.1'&&url.pathname==='/portfolio_rehearsal'&&!url.search&&!url.hash,
  'Use TEST_DATABASE_URL for a fresh loopback portfolio_rehearsal database');
process.env.DATABASE_URL=url.href;
process.env.NODE_ENV='test';
process.env.JWT_SECRET=randomBytes(40).toString('hex');
const {db}=await import('../dist/src/lib/db.js');
const {hashPassword}=await import('../dist/src/lib/auth.js');
const {default:app}=await import('../dist/src/app.js');
let server,browser;
try{
  for(const model of [db.user,db.brand,db.media,db.siteSettings,db.project,db.content,db.backupRecord]){
    assert.equal(await model.count(),0,'Requires an empty QA database');
  }
  const email='operator@example.test', password=randomBytes(24).toString('hex');
  const user=await db.user.create({data:{email,passwordHash:await hashPassword(password),role:'ADMIN'}});
  server=app.listen(0,'127.0.0.1');
  await once(server,'listening');
  const base='http://127.0.0.1:'+server.address().port;
  let cookie='';
  async function request(path,body,status=200,method='POST'){
    const res=await fetch(base+'/api/'+path,{method,headers:{cookie,'Content-Type':'application/json'},body:JSON.stringify(body),redirect:'manual'});
    if(res.status!==status)console.log(path, (await res.clone().json().catch(()=>({}))).error);
    assert.equal(res.status,status,path+' returned '+res.status);
    if(path==='auth/login')cookie=res.headers.get('set-cookie').split(';')[0];
    return res.json();
  }
  await request('auth/login',{email,password});
  await request('admin/maintenance/control-center',{pageStudio:{cmsEnabled:true,publicEnabled:true}},200,'PATCH');
  const api='admin/page-studio/',home=api+'homepage-studio';
  const get=path=>request(path,undefined,200,'GET');
  const version=record=>({expectedUpdatedAt:record.updatedAt});

  const menus=api+'navigation';
  const menu={name:'Studio links',items:[{id:'one',label:'Portfolio',url:'/work.html'}],styles:{locations:['HOME']}};
  const {preset}=await request(menus,menu,201);
  const path=menus+'/'+preset.id;
  const publicSets=async()=> (await get('public/settings')).settings.menuSets;
  assert.equal((await publicSets()).length,0);
  const live=(await request(path+'/publish',version(preset))).preset;
  const widget={id:'links',type:'NAVIGATION',enabled:true,widgetVersion:1,data:{source:'NAMED',menuSetId:preset.id,appearance:'GLASS_CAPSULE',alignment:'CENTER',showLogo:true,showCta:true,sticky:true,dropdownHover:true},children:[]};
  const heading={...widget,id:'title',type:'HEADING',data:{level:1,text:'Navigation check'}};
  const {page}=await request(api+'pages',{title:'Navigation check',slug:'navigation-check',path:'/pages/navigation-check',blocks:[heading,widget],navbarPresetId:preset.id},201);
  const publishedPage=(await request(api+'pages/'+page.id+'/publish',version(page))).page;
  const initial=(await get(home)).state;
  const layout=initial.draft;
  layout.blocks.push(widget);
  const draftHome=(await request(home,{layout,...version(initial)},200,'PATCH')).state;
  await request(home+'/publish',version(draftHome));
  const usage=(await get(path+'/usage')).usage;
  assert.equal(usage.pages.length,1);
  assert.deepEqual(usage.widgets.map(w=>w.surface).sort(),['HOMEPAGE','PAGE']);
  const updated=(await request(path,{...version(live),items:[{...menu.items[0],label:'Selected client work'}]},200,'PATCH')).preset;
  const history=async()=> (await get(path+'/revisions')).revisions;
  const restore=path+'/revisions/'+(await history())[0].id+'/restore';
  await request(path,version(live),409,'PATCH');
  await request(path+'/publish',version(live),409);
  await request(restore,version(live),409);
  assert.equal((await publicSets())[0].items[0].label,'Portfolio');
  const published=(await request(path+'/publish',version(updated))).preset;
  const reverted=(await request(restore,version(published))).preset;
  assert.equal(reverted.items[0].label,'Portfolio');
  const verify=async label=>{
    assert.equal((await publicSets())[0].items[0].label,label);
    const homeData=await get('public/page-studio/homepage-layout');
    assert.equal(homeData.settings.menuSets[0].items[0].label,label);
    assert.equal(homeData.layout.blocks.at(-1).data.menuSetId,preset.id);
    if(process.env.MENU_BROWSER!=='1')return;
    const {chromium}=await import('@playwright/test');
    browser??=await chromium.launch({channel:'chrome',headless:true});
    for(const width of [390,820,1440]){
      const tab=await browser.newPage({viewport:{width,height:900}});
      await tab.route('**/*',r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
      await tab.goto(base+publishedPage.publishedPath,{waitUntil:'domcontentloaded'});
      const link=tab.locator('[data-menu-widget] a[href="/work.html"]').first();
      await link.waitFor({state:'attached',timeout:5000});
      assert.equal((await link.innerText()).toLowerCase(),label.toLowerCase());
      await tab.screenshot({path:'test-results/p7-widget-'+width+'.png'});
      await tab.close();
    }
    console.log('PASS actual published widget at 390/820/1440:',label);
  };
  await verify('Selected client work');
  await request(path+'/publish',version(reverted));
  await verify('Portfolio');
  const other=(await request(menus,{...menu,name:'Replacement'},201)).preset;
  await request(menus+'/'+other.id+'/publish',version(other));
  assert.equal((await history())[0].sourceAction,'REASSIGN');
  const transferred=(await get(path+'/usage')).usage;
  assert.deepEqual(transferred.locations,[]);
  assert.equal(transferred.canDelete,false);
  await request(path,version(reverted),409,'DELETE');
  await db.user.update({where:{id:user.id},data:{role:'VIEWER'}});
  await request('auth/login',{email,password});
  await request(menus,menu,403);
  console.log('PASS draft isolation, stale saves and publishing, restore, propagation, location transfer, usage guard, viewer denial');
}finally{
  await browser?.close();
  server?.close();
  await db.$disconnect();
}
