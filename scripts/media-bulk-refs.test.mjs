import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

import {findMediaReferences,loadMediaReferenceCatalog} from '../dist/src/lib/media-bulk-refs.js';
import {z} from 'zod';
import {Prisma} from '@prisma/client';
const adminSource=await readFile(new URL('../src/routes/admin.ts',import.meta.url),'utf8');

test('media reference catalog preserves every existing deletion guard',()=>{
  const catalog={
    projects:[{title:'Case study',coverImage:'/assets/cover.jpg?width=900',gallery:[{url:'/assets/gallery.jpg'}],projectBlocks:[{data:{image:'/assets/block.jpg'}}]}],
    content:[{title:'Journal',coverImage:'/assets/journal.jpg',gallery:[{url:'/assets/journal-gallery.jpg'}],body:'Inline ![](/assets/body.jpg)'}],
    brands:[{name:'Brand',logoAsset:'/assets/brand.svg',logoDark:'/assets/brand-dark.svg'}],
    testimonials:[{client:'Client',photo:'/assets/person.jpg'}],
    settings:{heroImage:'/assets/hero.jpg',ogImage:'/assets/og.jpg',nested:{image:'/assets/nested.jpg'}}
  };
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

test('one catalog load stays at five queries for a 100-file bulk request',async()=>{
  const calls=[];
  const model=(name,result=[])=>({findMany:async args=>{calls.push([name,args]);return result}});
  const client={
    project:model('project'),content:model('content'),brand:model('brand'),testimonial:model('testimonial'),
    siteSettings:{findFirst:async()=>{calls.push(['siteSettings']);return null}}
  };
  const catalog=await loadMediaReferenceCatalog(client);
  const rows=Array.from({length:100},(_,index)=>({url:`/asset-${index}.jpg`}));
  assert.equal(calls.length,5);
  assert.equal(rows.filter(row=>findMediaReferences(catalog,row.url).length).length,0);
  assert.equal(calls.length,5);
  assert.deepEqual(calls.map(([name])=>name).sort(),['brand','content','project','siteSettings','testimonial']);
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
  const tx={
    project:{findMany:async()=>[{title:'Used',projectBlocks:[{url:'/used.jpg'}]}]},
    content:empty,brand:empty,testimonial:empty,siteSettings:{findFirst:async()=>null},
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
