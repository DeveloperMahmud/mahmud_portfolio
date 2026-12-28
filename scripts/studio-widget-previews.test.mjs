import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const read=path=>readFile(new URL('../'+path,import.meta.url),'utf8');

test('widget previews cover the studio families without external media or links',async()=>{
  const source=await read('portfolio/studio-widget-previews.js');
  for(const kind of ['navigation','hero','media','cards','timeline','metrics','quote','layout','text'])assert.match(source,new RegExp(`['"]?${kind}['"]?`));
  assert.match(source,/aria-hidden/);
  assert.match(source,/MutationObserver/);
  assert.doesNotMatch(source,/(?:fetch|iframe|<a\b|window\.open|http:\/\/|https:\/\/)/i);
  assert.doesNotMatch(source,/innerHTML\s*=/);
});

test('widget preview CSS is responsive, reduced-motion safe and keyboard visible',async()=>{
  const css=await read('portfolio/studio-widget-previews.css');
  assert.match(css,/:focus-visible/);
  assert.match(css,/@media \(prefers-reduced-motion:reduce\)/);
  assert.match(css,/@media \(max-width:820px\)/);
  assert.match(css,/pointer-events:none/);
  assert.match(css,/grid-column:1\/-1/);
});

test('Page Studio can wire previews as isolated static assets',async()=>{
  const [script,style,page]=await Promise.all([read('portfolio/studio-widget-previews.js'),read('portfolio/studio-widget-previews.css'),read('portfolio/page-studio.html')]);
  assert.match(script,/window\.StudioWidgetPreviews=\{decorateRoot,previewKind\}/);
  assert.match(page,/href="\/studio-widget-previews\.css\?v=\d+"/);
  assert.match(page,/src="\/studio-widget-previews\.js\?v=\d+" defer/);
  assert.ok(script.length<9000,'preview runtime remains small');
  assert.ok(style.length<9000,'preview styling remains small');
});

test('design settings round trip without narrowing earlier widget styles',async()=>{
  const {tsImport}=await import('tsx/esm/api');
  const {defaultBlock,studioBlocksSchema,pageStudioConfigSchema}=await tsImport('../src/lib/page-studio.ts',import.meta.url);
  const widgetDefaults={typographyPreset:'EDITORIAL',colorPreset:'INK',spacingPreset:'TIGHT'};
  assert.deepEqual(pageStudioConfigSchema.parse({widgetDefaults}).widgetDefaults,widgetDefaults);
  const block=defaultBlock('HEADING','device-heading');
  Object.assign(block.style,widgetDefaults,{paddingX:500});
  block.responsive.mobile={fontSize:25,letterSpacing:-.5,paddingX:0};
  assert.deepEqual(studioBlocksSchema.parse([block])[0],block);
  for(const invalid of [{fontSize:200},{paddingY:-1},{gap:'1rem'},{position:'fixed'}]){
    block.responsive.mobile=invalid;
    assert.equal(studioBlocksSchema.safeParse([block]).success,false);
  }
  assert.equal(pageStudioConfigSchema.safeParse({widgetDefaults:{...widgetDefaults,colorPreset:'url(example)'}}).success,false);
});
