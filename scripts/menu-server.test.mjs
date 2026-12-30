import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import {once} from 'node:events';
import {register} from 'tsx/esm/api';

test('Menu drafts, assignments, published snapshots and history stay separate',async t=>{
  t.after(register());
  const records=[],revisions=[],pages=[];
  const db={
    adminSession:{create:async()=>({id:'fixture'}),findFirst:async()=>({lastSeenAt:new Date(),expiresAt:new Date(Date.now()+28800000)})},
    user:{findUnique:async()=>({active:true,role,updatedAt:new Date(0)})},
    siteSettings:{findFirst:async()=>({pageStudioConfig:{cmsEnabled:true}})},
    navigationPreset:{
      findMany:async({where})=>records.filter(r=>!r.deletedAt&&(!where.status||where.status===r.status)&&where.id?.not!==r.id),
      findFirst:async({where})=>records.find(r=>r.id===where.id&&!r.deletedAt),
      create:async({data})=>{const row={...data,updatedAt:new Date(1),id:'menu'+records.length};records.push(row);return row},
      update:async({where,data})=>{const index=records.findIndex(r=>r.id===where.id);return records[index]={...records[index],...data,updatedAt:new Date(+records[index].updatedAt+1)}}
    },
    customPage:{findMany:async()=>pages},homepageSection:{findUnique:async()=>null},reusableBlock:{findMany:async()=>[]},
    contentRevision:{
      findFirst:async({where})=>revisions.find(r=>r.resourceId===where.resourceId&&(!where.id||r.id===where.id)),
      create:async({data})=>{const row={...data,id:'rev'+revisions.length};revisions.unshift(row);return row},
      findMany:async({skip})=>skip?[]:revisions
    },
    activityLog:{create:async()=>{}},$queryRaw:async()=>[],$transaction:async fn=>fn(db)
  };
  globalThis.portfolioPrisma=db;
  const {default:router}=await import('../src/routes/page-studio.ts');
  const {publicMenuSet,navigationPresetSchema}=await import('../src/lib/navigation-presets.ts');
  const {homepageStudioLayoutSchema}=await import('../src/lib/homepage-studio.ts');
  const {studioBlocksSchema}=await import('../src/lib/page-studio.ts');
  const block={type:'NAVIGATION',id:'menu-widget',data:{source:'NAMED',menuSetId:'menu0',appearance:'SOLID',alignment:'LEFT',showLogo:true,showCta:true,sticky:false,dropdownHover:true}};
  assert.ok(studioBlocksSchema.safeParse([block]).success);
  assert.ok(homepageStudioLayoutSchema.safeParse({blocks:[block]}).success);
  const invalid={...block,data:{...block.data,menuSetId:''}};
  assert.equal(studioBlocksSchema.safeParse([invalid]).success,false);
  assert.equal(homepageStudioLayoutSchema.safeParse({blocks:[invalid]}).success,false);
  const {setSession}=await import('../src/lib/auth.ts');
  const app=express();
  let role='ADMIN';
  app.use(express.json(),async(req,res,next)=>{
    req.cookies={};
    if(role)await setSession(req,{cookie:(name,token)=>{req.cookies[name]=token}},'test-user',role);
    next();
  },router);
  const server=app.listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(()=>{server.closeAllConnections();server.close();delete globalThis.portfolioPrisma});
  const request=async(path='',method='GET',body)=>{
    if(path && method!=='GET')body={expectedUpdatedAt:records.find(row=>row.id===path.split('/')[1])?.updatedAt,...body};
    return fetch('http://127.0.0.1:'+server.address().port+'/navigation'+path,{method,headers:{'Content-Type':'application/json'},body:body&&JSON.stringify(body)});};
  const initial={name:'Main',styles:{locations:['HOME']},items:[{id:'a',label:'Home',url:'/',children:[{id:'b',label:'Work',url:'/work.html'}]},{id:'c',label:'Hidden',url:'/hire',enabled:false}]};
  role=null;assert.equal((await request()).status,401);
  role='EDITOR';assert.equal((await request('','POST',initial)).status,403);
  role='ADMIN';
  for(const url of ['javascript:alert(1)','//example.org','/\\example.org','data:text/html,hi']){
    assert.equal(navigationPresetSchema.safeParse({...initial,items:[{id:'invalid',label:'Unsafe',url}]}).success,false);
  }
  assert.equal((await request('','POST',initial)).status,201);
  assert.equal(publicMenuSet(records[0].publishedSnapshot),null);
  assert.equal((await request('/menu0/publish','POST')).status,200);
  assert.equal((await request('/menu0/publish','POST',{expectedUpdatedAt:new Date(1)})).status,409);
  const live=()=>publicMenuSet(records[0].publishedSnapshot);
  assert.equal(live().items.length,1);
  assert.equal(live().items[0].children[0].label,'Work');
  assert.equal((await request('/menu0','PATCH',{name:'Changed',styles:{locations:[]}})).status,200);
  assert.equal(live().name,'Main');
  assert.equal((await request('/menu0','DELETE')).status,409);
  assert.equal((await request('/menu0/revisions/'+revisions[0].id+'/restore','POST')).status,200);
  assert.equal(records[0].name,'Main');
  assert.equal((await request('','POST',{...initial,name:'Other'})).status,201);
  assert.equal((await request('/menu1/publish','POST')).status,200);
  assert.deepEqual(live().styles.locations,[]);
  pages.push({id:'page',title:'Landing',publishedSnapshot:{blocks:[{data:{menuSetId:'menu0'}}]}});
  assert.equal((await request('/menu0','DELETE')).status,409);
  pages.length=0;
  assert.equal((await request('/menu0','DELETE')).status,204);
});
