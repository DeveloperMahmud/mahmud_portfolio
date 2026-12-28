import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {renderHeroImage} from '../src/lib/hero-image.ts';

const html=await readFile('portfolio/index.html','utf8');
const {images}=JSON.parse(await readFile('vercel.json','utf8'));
const origin='https://'+images.remotePatterns[0].hostname;
const src=origin+'/portfolio/2026-test.png';
test('CMS hero preload matches responsive image and honors Vercel image limits',()=>{
  const out=renderHeroImage(html,{heroImage:null,heroConfig:{desktopImage:src}},true);
  assert.ok(out.includes('src="'+src+'"'));
  assert.ok(out.includes('href="'+src+'"'));
  const preload=out.match(/imagesrcset="([^"]+)"/)[1];
  assert.equal(preload,out.match(/ srcset="([^"]+)"/)[1]);
  for(const width of images.sizes)assert.ok(preload.includes('&amp;w='+width+'&amp;q=80 '+width+'w'));
  assert.ok(!renderHeroImage(html,{heroImage:src,heroConfig:null},false).includes('/_vercel/image'));
});
test('unrecognized hero origins, non-images and URL credentials keep fallback',()=>{
  for(const heroImage of ['https://example.org/portfolio/a.png',origin+'/portfolio/file.svg',src+'?sig=abc',src.replace('https://','https://test@'),origin+'/portfolio/../private.png','javascript:alert(1)']){
    assert.equal(renderHeroImage(html,{heroImage,heroConfig:null},true),html);
  }
});
