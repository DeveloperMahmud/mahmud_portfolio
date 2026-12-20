import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

import {mediaModels,findMediaReferences,loadMediaReferenceCatalog} from '../dist/src/lib/media-bulk-refs.js';
import {z} from 'zod';
import {Prisma} from '@prisma/client';
const models=()=>Object.fromEntries(mediaModels.map(key=>[key,{findMany:async()=>[]}]));
const adminSource=await readFile(new URL('../src/routes/admin.ts',import.meta.url),'utf8');

test('media reference catalog preserves every existing deletion guard',async()=>{
  const fixture={
    projects:[{title:'Case study',coverImage:'/assets/cover.jpg?width=900',gallery:[{url:'/assets/gallery.jpg'}],projectBlocks:[{data:{image:'/assets/block.jpg'}}]}],
    content:[{title:'Journal',coverImage:'/assets/journal.jpg',gallery:[{url:'/assets/journal-gallery.jpg'}],body:'Inline ![](/assets/body.jpg)'}],
    brands:[{name:'Brand',logoAsset:'/assets/brand.svg',logoDark:'/assets/brand-dark.svg'}],
    testimonials:[{client:'Client',photo:'/assets/person.jpg'}],
    settings:{heroImage:'/assets/hero.jpg',ogImage:'/assets/og.jpg',skillsConfig:{image:'/assets/nested.jpg'}}
  };
  const client=models();
  for(const [key,rows] of Object.entries({project:fixture.projects,content:fixture.content,brand:fixture.brands,testimonial:fixture.testimonials,siteSettings:[fixture.settings]}))client[key]={findMany:async()=>rows};
  const catalog=await loadMediaReferenceCatalog(client);
  assert.deepEqual(findMediaReferences(catalog,'/assets/cover.jpg'),['Project: Case study']);
  assert.deepEqual(findMediaReferences(catalog,'/assets/gallery.jpg'),['Project: Case study']);
  assert.deepEqual(findMediaReferences(catalog,'/assets/block.jpg'),['Project: Case study']);
  assert.deepEqual(findMediaReferences(catalog,'/assets/journal.jpg'),['Content: Journal']);
  assert.deepEqual(findMediaReferences(catalog,'/assets/journal-gallery.jpg'),['Content: Journal']);
  assert.deepEqual(findMediaReferences(catalog,'/assets/body.jpg'),['Content: Journal']);
  assert.deepEqual(findMediaReferences(catalog,'/assets/brand.svg'),['Brand: Brand']);
  assert.deepEqual(findMediaReferences(catalog,'/assets/person.jpg'),['Testimonial: Client']);
  assert.deepEqual(findMediaReferences(catalog,'/assets/nested.jpg'),['Site settings']);
  assert.deepEqual(findMediaReferences(catalog,'/assets/free.jpg'),[]);
});

test('bulk media trash uses one shared catalog and one atomic update',()=>{
  const start=adminSource.indexOf("router.post('/media/bulk-delete'");
  const end=adminSource.indexOf('\nfunction text(',start);
  const route=adminSource.slice(start,end);
  assert.ok(start>0&&end>start);
  assert.match(route,/db\.\$transaction\(async tx=>/);
  assert.match(route,/loadMediaReferenceCatalog\(tx\)/);
  assert.equal((route.match(/loadMediaReferenceCatalog\(tx\)/g)||[]).length,1);
  assert.match(route,/tx\.media\.updateMany\(/);
  assert.doesNotMatch(route,/for\s*\([^)]*\)\s*\{[^}]*await tx\.media\.update/);
  assert.match(route,/deletedAt:null/);
  assert.match(route,/TransactionIsolationLevel\.Serializable/);
});

test('one catalog load reads each reference surface once for a 100-file bulk request',async()=>{
  const calls=[];
  const model=(name,result=[])=>({findMany:async args=>{calls.push([name,args]);return result}});
  const client=Object.fromEntries(mediaModels.map(name=>[name,model(name)]));
  const catalog=await loadMediaReferenceCatalog(client);
  const rows=Array.from({length:100},(_,index)=>({url:`/asset-${index}.jpg`}));
  assert.equal(calls.length,mediaModels.length);
  assert.equal(rows.filter(row=>findMediaReferences(catalog,row.url).length).length,0);
  assert.equal(calls.length,mediaModels.length);
  assert.deepEqual(calls.map(([name])=>name).sort(),[...mediaModels].sort());
});

test('single media trash is atomic and keeps its activity record',()=>{
  const start=adminSource.indexOf("router.delete('/media/:id'");
  const end=adminSource.indexOf("router.post('/media/bulk-delete'",start);
  const route=adminSource.slice(start,end);
  assert.match(route,/db\.\$transaction\(async tx=>/);
  assert.match(route,/findMediaReferences\(await loadMediaReferenceCatalog\(tx\),media\.url\)/);
  assert.match(route,/tx\.activityLog\.create/);
  assert.match(route,/TransactionIsolationLevel\.Serializable/);
});

test('bulk route keeps referenced files, skips missing rows and only trashes active free IDs',async()=>{
  const start=adminSource.indexOf("router.post('/media/bulk-delete'");
  const source=adminSource.slice(start,adminSource.indexOf('\nfunction text(',start));
  const routeJs=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText;
  let handler,payload,write;
  const empty={findMany:async()=>[]};
  const tx={...models(),
    project:{findMany:async()=>[{title:'Used',projectBlocks:[{url:'/used.jpg'}]}]},
    content:empty,brand:empty,testimonial:empty,siteSettings:empty,
    media:{
      findMany:async args=>{
        assert.equal(args.where.deletedAt,null);
        return ['used','free'].map(id=>({id,filename:id+'.jpg',url:'/'+id+'.jpg'}));
      },
      updateMany:async args=>{write=args;return {count:1}}
    }
  };
  const db={$transaction:async(callback,opts)=>{
    assert.equal(opts.isolationLevel,'Serializable');
    return callback(tx);
  }};
  new Function('router','db','Prisma','z','findMediaReferences','loadMediaReferenceCatalog',routeJs)(
    {post:(_,fn)=>{handler=fn}},db,Prisma,z,findMediaReferences,loadMediaReferenceCatalog
  );
  await handler({body:{ids:['used','free','missing']}},{json:v=>{payload=v}});
  assert.deepEqual(write.where,{id:{in:['free']},deletedAt:null});
  assert.equal(write.data.status,'TRASHED');
  assert.deepEqual(payload,{deleted:1,blocked:[{id:'used',filename:'used.jpg',references:['Project: Used']}],permanent:false});
});

test('CMS image replacement respects URL boundaries and keeps review records immutable',async()=>{
  const {mediaPlan,mediaImpact,applyMediaPlan}=await import('../dist/src/lib/media-bulk-refs.js');
  const client=models(),url='/uploads/one.jpg',target='/uploads/two.webp',writes=[];
  const entry=(id,fields)=>({id,...fields});
  for(const [model,fields] of Object.entries({
    project:{projectBlocks:[{url:url+'?w=40'}],sliderThumbnail:url},
    customPage:{blocks:[{src:url}],publishedSnapshot:{cover:url}},
    homepageSection:{config:{cover:url}},
    navigationPreset:{publishedSnapshot:{icon:url}},
    pageTemplate:{thumbnail:url},reusableBlock:{block:{image:url}},creativeTool:{publishedSnapshot:{ogImage:url}},
    entityProfile:{portrait:url},seoSettings:{defaultOgImage:url},testimonial:{photo:url},brand:{logoDark:url},
    siteSettings:{skillsConfig:[{icon:url}]},
    content:{body:'<img src="'+url+'"> ![]('+url+') '+url+'.png https://example.org'+url},
    reviewWorkspace:{portalConfig:{image:url}},reviewVersion:{publicUrl:url}
  }))client[model]={findMany:async()=>[entry(model,fields)],update:async change=>writes.push(change)};
  const catalog=await loadMediaReferenceCatalog(client),plan=mediaPlan(catalog,url,target);
  assert.equal(plan.length,15);
  const before=mediaImpact(mediaPlan(catalog,url),'source',url);
  assert.equal(before.impactToken,mediaImpact(plan,'source',url).impactToken);
  assert.notEqual(before.impactToken,mediaImpact(plan.slice(1),'source',url).impactToken);
  assert.equal(before.usages.filter(u=>u.locked).length,2);
  await applyMediaPlan(client,plan);
  assert.equal(writes.length,13);
  assert.equal(writes.find(x=>x.where.id==='project').data.projectBlocks[0].url,target+'?w=40');
  assert.equal(writes.find(x=>x.where.id==='content').data.body,'<img src="'+target+'"> ![]('+target+') '+url+'.png https://example.org'+url);
  assert.equal(writes.filter(x=>x.where.id.startsWith('review')).length,0);
});
