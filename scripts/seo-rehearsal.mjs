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
let server;
try{
  for(const model of [db.user,db.brand,db.media,db.siteSettings,db.project,db.content,db.backupRecord]){
    assert.equal(await model.count(),0,'Requires an empty QA database');
  }
  const email='operator@example.test', password=randomBytes(24).toString('hex');
  await db.user.create({data:{email,passwordHash:await hashPassword(password),role:'ADMIN'}});
  server=app.listen(0,'127.0.0.1');
  await once(server,'listening');
  const base='http://127.0.0.1:'+server.address().port;
  for(const [alias,archive] of [['/work','/work.html'],['/journal','/blog.html']]){
    const query='?category=Brand%20Identity&sort=latest';
    const response=await fetch(base+alias+query,{redirect:'manual'});
    assert.equal(response.status,301);
    assert.equal(response.headers.get('location'),archive+query);
  }
  let cookie='';
  async function request(path,body,status=200,method='POST'){
    const res=await fetch(base+'/api/'+path,{method,headers:{cookie,'Content-Type':'application/json'},body:JSON.stringify(body),redirect:'manual'});
    assert.equal(res.status,status,path+' returned '+res.status);
    if(path==='auth/login')cookie=res.headers.get('set-cookie').split(';')[0];
    return res.json();
  }
  await request('auth/login',{email,password});
  await request('admin/maintenance/control-center',{pageStudio:{cmsEnabled:true,publicEnabled:true}},200,'PATCH');
  const api='admin/page-studio/';
  const version=record=>({expectedUpdatedAt:record.updatedAt});
  const term=await db.taxonomyTerm.create({data:{name:'Rehearsal',slug:'rehearsal'}});
  const block={id:'title',type:'HEADING',widgetVersion:1,enabled:true,data:{text:'Studio workflow',level:1},children:[],style:{},responsive:{},motion:{}};
  const {page}=await request(api+'pages',{title:'Studio workflow',slug:'workflow',path:'/pages/workflow',blocks:[block],termIds:[term.id]},201);
  const path=api+'pages/'+page.id;
  const live='public/page-studio/pages/workflow';
  await request(live,undefined,404,'GET');
  await request(path+'/publish',version(page));

  const toolApi='admin/creative-tools';
  const draft=(await request(toolApi,{title:'Alpha workflow',slug:'qa-alpha',kind:'MINI',category:'QA WORKFLOW'},201)).tool;
  const tool=(await request(toolApi+'/'+draft.id,{...version(draft),

    title:'Alpha workflow edited',shortDescription:'A verified database rehearsal record.',overview:'Created only inside the disposable integration database.',
    visibility:'PUBLIC',visible:true,featured:false,sortOrder:20,noIndex:false,includeSitemap:true,demoMode:'CONCEPT',demoNotice:'QA concept record.',
    demoUrl:'/creative-lab/qa-alpha/demo',primaryLabel:'VIEW CONCEPT DEMO',primaryBehavior:'DEMO'

  },200,'PATCH')).tool;
  await request(toolApi+'/'+tool.id+'/publish',version(tool));
  const project={title:'Work',slug:'sample',category:'QA',status:'PUBLISHED',visibility:'PUBLIC'};
  await db.project.create({data:project});
  await db.project.create({data:{...project,slug:'nonpublic',clientOnly:true}});
  await db.content.create({data:{title:'Post',slug:'post',body:'QA',status:'PUBLISHED',coverImage:'assets/demo.svg'}});
  await db.content.create({data:{title:'Draft',slug:'draft',body:'QA',status:'DRAFT'}});
  async function read(route){
    const res=await fetch(base+route,{redirect:'manual'});
    assert.equal(res.status,200,route);
    return res.text();
  }
  const xml=await read('/sitemap.xml');
  const paths=[...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>new URL(m[1]).pathname);
  assert.equal(new Set(paths).size,paths.length);
  assert.doesNotMatch(xml,/nonpublic|\/journal\/draft|\/admin\.html/);
  assert.match(await read('/robots.txt'),/Sitemap: https?:\/\/.+\/sitemap.xml/);
  for(const route of ['/','/services/amazon-ecommerce','/work/sample','/journal/post','/creative-lab/qa-alpha','/pages/workflow'])assert.ok(paths.includes(route),route);
  async function verify(route,suffix){
    const html=await read(route);
    const images=[...html.matchAll(/(?:property="og:image"|name="twitter:image") content="([^"]+)"/g)].map(m=>m[1]);
    assert.equal(images.length,2,route);
    assert.equal(images[0],images[1]);
    assert.equal(new URL(images[0]).pathname,suffix,route);
    assert.equal((html.match(/rel="canonical"/g)||[]).length,1,route);
  }
  for(const route of paths)await verify(route,'/assets/portfolio-share.jpg');
  const asset=await fetch(base+'/assets/portfolio-share.jpg');
  assert.equal(asset.headers.get('content-type'),'image/jpeg');
  await db.seoSettings.create({data:{defaultOgImage:'/assets/brand.jpg',canonicalOrigin:'https://example.test'}});
  assert.ok((await read('/robots.txt')).includes('Sitemap: https://example.test/sitemap.xml'));
  assert.ok((await read('/sitemap.xml')).includes('<loc>https://example.test/</loc>'));
  for(const route of paths)await verify(route,'/assets/brand.jpg');
  await db.project.update({where:{slug:'sample'},data:{coverImage:'assets/cover.jpg'}});
  await verify('/work/sample','/assets/cover.jpg');
  await db.project.update({where:{slug:'sample'},data:{ogImage:'/social.jpg'}});
  await verify('/work/sample','/social.jpg');
  console.log('PASS sitemap, robots, canonical, image priority and fallback on',paths.length,'routes');
}finally{server?.close();await db.$disconnect()}
