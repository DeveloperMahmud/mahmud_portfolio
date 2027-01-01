import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import 'tsx/esm';
import {homeStyles} from '../src/lib/home-styles.ts';

test('home CSS delivery preserves cascade, font fallback and nav ownership',async()=>{
  const {css,template,version}=await homeStyles('portfolio');
  const source=await readFile('portfolio/index.html','utf8');
  const files=Array.from(source.matchAll(/<link rel="stylesheet" href="\/?([a-z0-9-]+\.css)/g),m=>m[1]);
  assert.ok(files.length>=19);
  assert.equal(css,(await Promise.all(files.map(f=>readFile('portfolio/'+f,'utf8')))).join('\n'));
  assert.ok(template.includes('/home-delivery.css?v='+version));
  assert.equal(template.match(/data-public-capsule-nav/g).length,1);
  assert.match(template,/noscript><link href="https:\/\/fonts.googleapis.com/);
  assert.match(template,/data-home-font media="print"/);
});
