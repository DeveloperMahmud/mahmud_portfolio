import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
test('responsive CMS thumbnails and public cards preserve originals and exclude signed assets',()=>{
 const window={},document={documentElement:{hasAttribute:()=>false},addEventListener(){}},location={hostname:'mahmudportfolio-azure.vercel.app'};
 vm.runInNewContext(readFileSync('portfolio/responsive-media.js','utf8'),{window,document,location});
 const url='https://mlu9eh7wzxfdj4wf.public.blob.vercel-storage.com/portfolio/sample.png';
 assert.match(window.mhVariants(url,'thumb'),/320w/);
 assert.doesNotMatch(window.mhVariants(url,'thumb'),/1600w/);
 assert.match(window.mhVariants(url),/1600w/);
 for(const value of [url+'?private=1',url+'.svg',url.replace('portfolio','private'),url.replace('sample','../sample'),'https://example.org/x.jpg'])assert.equal(window.mhVariants(value),'');
 const local='/assets/case-studies/behance/eyeshadow-pink/cover.webp';
 assert.match(window.mhVariants(local),/card.webp/);
 assert.equal(window.mhVariants(local,'wide'),'');
 document.documentElement.hasAttribute=()=>true;
 assert.equal(window.mhVariants(local),'');
 assert.equal(window.mhVariants(url),'');
 document.documentElement.hasAttribute=()=>false;
 location.hostname='localhost';
 assert.equal(window.mhVariants(url),'');
});

test('portable covers exist for every imported case and respect original mode',async()=>{
 const {behanceCaseStudies}=await import('./behance-case-studies.mjs');
 let original=false;
 const window={},document={documentElement:{hasAttribute:()=>original},addEventListener(){}};
 vm.runInNewContext(readFileSync('portfolio/responsive-media.js','utf8'),{window,document,location:{hostname:'localhost'}});
 for(const {project:{coverImage}} of behanceCaseStudies){
   original=false;
   const card=window.mhCardSource(coverImage);
   assert.match(card,/card\.webp$/);
   const bytes=readFileSync('portfolio'+card);
   assert.equal(bytes.toString('ascii',8,12),'WEBP');
   assert.ok(bytes.length<readFileSync('portfolio'+coverImage).length);
   original=true;
   assert.equal(window.mhCardSource(coverImage),coverImage);
 }
});
