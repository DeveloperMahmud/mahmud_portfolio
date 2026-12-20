import {mediaModels,mediaPlan,loadMediaReferenceCatalog} from '../dist/src/lib/media-bulk-refs.js';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const helperSource=await readFile(new URL('../src/lib/media-list.ts',import.meta.url),'utf8');
const helperJs=ts.transpileModule(helperSource,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ES2022}}).outputText;
const helper=await import(`data:text/javascript;base64,${Buffer.from(helperJs).toString('base64')}`);

test('usage resolver indexes exact URLs and preserves journal body matching',()=>{
  const resolve=helper.createMediaUsageResolver({
    projects:[{title:'Case',coverImage:'/media/cover.jpg?width=800',gallery:[{url:'/media/gallery.jpg'}]}],
    content:[{title:'Journal',coverImage:'/media/journal.jpg',gallery:[],body:'Markdown ![](/media/inline.jpg)'}],
    brands:[{name:'Brand',logoAsset:'/media/brand.svg'}],
    testimonials:[{client:'Client',photo:'/media/client.jpg'}],
    settings:{heroImage:'/media/hero.jpg',ogImage:'/media/og.jpg'}
  });
  assert.deepEqual(resolve('/media/cover.jpg'),[{kind:'PROJECT COVER',label:'Case'}]);
  assert.deepEqual(resolve('/media/inline.jpg'),[{kind:'JOURNAL BODY',label:'Journal'}]);
  assert.equal(resolve('/media/missing.jpg').length,0);
});

test('search and pagination preserve combined substring behavior',()=>{
  const rows=[
    {originalName:'Brand',filename:'mark.svg',tags:['identity']},
    {originalName:'Photo',filename:'portrait.jpg',tags:['people']}
  ];
  assert.equal(helper.mediaMatchesSearch(rows[0],'brand mark'),true);
  assert.equal(helper.mediaMatchesSearch(rows[0],'mark.svg identity'),true);
  assert.equal(helper.mediaMatchesSearch(rows[1],'identity'),false);
  assert.deepEqual(helper.paginateMedia(Array.from({length:81},(_,id)=>id),99,40),{
    media:[80],total:81,page:3,pageSize:40,pages:3
  });
});

const adminSource=await readFile(new URL('../src/routes/admin.ts',import.meta.url),'utf8');
const routeStart=adminSource.indexOf("router.get('/media'");
const routeEnd=adminSource.indexOf("router.get('/media/quota'",routeStart);
const routeJs=ts.transpileModule(adminSource.slice(routeStart,routeEnd),{
  compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ES2022}
}).outputText;

async function createRoute(){
  const assets=Array.from({length:81},(_,id)=>({
    id:String(id).padStart(3,'0'),url:`/media/${id}.jpg`,originalName:`photo-${id}`,
    filename:`photo-${id}.jpg`,mimeType:id===80?'video/mp4':'image/jpeg',tags:id===79?['feature-tag']:[],createdAt:new Date(id)
  })).reverse();
  const calls=[];
  const applyWhere=where=>assets.filter(item=>!where.mimeType||item.mimeType.startsWith(where.mimeType.startsWith));
  const db={...Object.fromEntries(mediaModels.map(key=>[key,{findMany:async()=>[]} ])),
    media:{
      count:async({where})=>{calls.push({kind:'count',where});return applyWhere(where).length},
      findMany:async(args)=>{calls.push({kind:'media',args});return applyWhere(args.where).slice(args.skip||0,(args.skip||0)+(args.take||assets.length))}
    },
    project:{findMany:async()=>{calls.push({kind:'projects'});return [{title:'Used',coverImage:'/media/80.jpg'}]}},
    content:{findMany:async()=>{calls.push({kind:'content'});return []}},
    brand:{findMany:async()=>{calls.push({kind:'brands'});return []}},
    testimonial:{findMany:async()=>{calls.push({kind:'testimonials'});return []}},
    siteSettings:{findMany:async()=>{calls.push({kind:'settings'});return []}}
  };
  let handler;
  new Function('router','db','loadMediaReferenceCatalog','mediaPlan','createMediaUsageResolver','mediaMatchesSearch','paginateMedia',routeJs)(
    {get:(_path,value)=>{handler=value}},db,loadMediaReferenceCatalog,mediaPlan,helper.createMediaUsageResolver,helper.mediaMatchesSearch,helper.paginateMedia
  );
  const request=async query=>{
    let payload;
    await handler({query},{json:value=>{payload=value}});
    return payload;
  };
  return {request,calls};
}

test('ordinary pages use count, skip and take instead of loading the library',async()=>{
  const {request,calls}=await createRoute();
  const page=await request({page:'2'});
  assert.equal(page.total,81);
  assert.equal(page.page,2);
  assert.equal(page.media.length,40);
  const mediaCall=calls.find(call=>call.kind==='media');
  assert.equal(mediaCall.args.skip,40);
  assert.equal(mediaCall.args.take,40);
  assert.equal(calls.filter(call=>call.kind==='count').length,1);
});

test('MIME pages stay database paged while search and usage retain full-library semantics',async()=>{
  const typed=await createRoute();
  const video=await typed.request({type:'video/',page:'1'});
  assert.equal(video.total,1);
  assert.equal(video.media[0].id,'080');
  assert.equal(typed.calls.find(call=>call.kind==='media').args.where.mimeType.startsWith,'video/');

  const searched=await createRoute();
  const result=await searched.request({q:'feature-tag'});
  assert.equal(result.total,1);
  assert.equal(result.media[0].id,'079');
  assert.equal(searched.calls.some(call=>call.kind==='count'),false);

  const used=await createRoute();
  const referenced=await used.request({usage:'used'});
  assert.equal(referenced.total,1);
  assert.equal(referenced.media[0].id,'080');
  assert.equal(used.calls.some(call=>call.kind==='count'),false);
});
