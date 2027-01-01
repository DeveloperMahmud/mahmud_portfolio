import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import 'tsx/esm';
import {homeStyles} from '../src/lib/home-styles.ts';

test('home CSS delivery preserves cascade, font preloads and nav ownership',async()=>{
  const {css,template,version}=await homeStyles('portfolio');
  const source=await readFile('portfolio/index.html','utf8');
  const files=Array.from(source.matchAll(/<link rel="stylesheet" href="\/?([a-z0-9-]+\.css)/g),m=>m[1]);
  assert.ok(files.length>=19);
  assert.equal(css,(await Promise.all(files.map(f=>readFile('portfolio/'+f,'utf8')))).join('\n'));
  assert.ok(template.includes('/home-delivery.css?v='+version));
  assert.equal(template.match(/data-public-capsule-nav/g).length,1);
  assert.doesNotMatch(template,/fonts.googleapis.com/);
  const fonts=Array.from(template.matchAll(/as="font"[^>]*href="([^"]+)"/g),m=>m[1]);
  assert.equal(fonts.length,2);
  for(const font of fonts){
    assert.ok(css.includes(font));
    assert.equal((await readFile('portfolio'+font)).toString('ascii',0,4),'wOF2');
  }
});
