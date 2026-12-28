import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const source=await readFile(new URL('../portfolio/admin-link-audit.js',import.meta.url),'utf8');
test('public audit is bounded, same-origin and excludes sensitive routes',()=>{
  assert.match(source,/pages:20,assets:120,concurrency:4/);
  assert.match(source,/url\.origin!==location\.origin/);
  for(const path of ['/admin','/api','/auth','/account','/login','/logout','/preview','/share','/cron','/health'])assert.ok(source.includes(`'${path}'`));
  assert.match(source,/url\.username\|\|url\.password\|\|url\.search/);
  assert.match(source,/url\.hash=''/);
  assert.match(source,/credentials:'omit'/);
  assert.doesNotMatch(source,/method:'(?:POST|PATCH|PUT|DELETE)'/);
});
test('audit reports missing images, sample bytes and accessible UI',()=>{
  assert.match(source,/querySelectorAll\('a\[href\]'\)/);
  assert.match(source,/querySelectorAll\('img'\)/);
  assert.match(source,/Missing src/);
  assert.match(source,/sampledHtmlBytes/);
  assert.match(source,/not CDN bandwidth/);
  assert.match(source,/aria-live/);
  assert.match(source,/prefers-reduced-motion:reduce/);
  assert.match(source,/@media\(max-width:700px\)/);
  assert.match(source,/window\.mountLinkAudit=mountLinkAudit/);
});

test('Services renders all four mockups with a local fallback before CMS hydration',async()=>{
  const html=await readFile(new URL('../portfolio/services.html',import.meta.url),'utf8');
  const images=html.match(/<img id="services(?:Secondary|Device|Tertiary|Trust)Image"[^>]*>/g);
  assert.equal(images.length,4);
  for(const image of images)assert.ok(image.includes('src="/assets/media-placeholder.svg"'));
});
