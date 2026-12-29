import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
test('responsive CMS thumbnails and public cards preserve originals and exclude signed assets',()=>{
 const window={},document={addEventListener(){}},location={hostname:'mahmudportfolio-azure.vercel.app'};
 vm.runInNewContext(readFileSync('portfolio/responsive-media.js','utf8'),{window,document,location});
 const url='https://mlu9eh7wzxfdj4wf.public.blob.vercel-storage.com/portfolio/sample.png';
 assert.match(window.mhVariants(url,'thumb'),/320w/);
 assert.doesNotMatch(window.mhVariants(url,'thumb'),/1600w/);
 assert.match(window.mhVariants(url),/1600w/);
 for(const value of [url+'?private=1',url+'.svg',url.replace('portfolio','private'),url.replace('sample','../sample'),'https://example.org/x.jpg'])assert.equal(window.mhVariants(value),'');
 location.hostname='localhost';
 assert.equal(window.mhVariants(url),'');
});
