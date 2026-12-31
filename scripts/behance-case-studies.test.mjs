import test from 'node:test';
import assert from 'node:assert/strict';
import { access, readFile } from 'node:fs/promises';
import { behanceCaseStudies } from './behance-case-studies.mjs';

const repoUrl = path => new URL(`../${path.replace(/^\//, 'portfolio/')}`, import.meta.url);

test('Behance drafts keep owner-published provenance and unique slugs', () => {
  assert.equal(behanceCaseStudies.length, 28);
  const slugs = new Set();

  for (const entry of behanceCaseStudies) {
    assert.equal(entry.source.platform, 'Behance');
    assert.equal(entry.source.owner, 'Mahmudul Hassan');
    assert.match(entry.source.projectUrl, /^https:\/\/www\.behance\.net\/gallery\/\d+\//);
    assert.equal(entry.project.status, 'DRAFT');
    assert.equal(entry.project.visibility, 'PUBLIC');
    assert.ok(entry.project.role);
    assert.ok(entry.project.challenge);
    assert.ok(entry.project.process);
    assert.ok(entry.project.deliverables.length >= 5);
    assert.deepEqual(entry.project.resultMetrics, []);
    assert.ok(!slugs.has(entry.project.slug), `duplicate slug: ${entry.project.slug}`);
    slugs.add(entry.project.slug);
  }
});

test('powder-brush draft preserves the verified responsive evidence boundary', () => {
  const { source, project } = behanceCaseStudies[1];
  assert.equal(source.publishedAt, '2025-06-03');
  assert.deepEqual(project.tools, ['Adobe Photoshop', 'Adobe Illustrator']);
  assert.equal(project.gallery.length, 3);
  assert.equal(project.liveUrl, null);
  assert.match(project.results, /No sales, conversion-rate, ranking, revenue, or client-approval result is claimed/);
  assert.match(project.process, /observable presentation structure/);
});

test('face-kit draft preserves responsive boards and Photoshop-only attribution', () => {
  const { source, project } = behanceCaseStudies[2];
  assert.equal(source.publishedAt, '2025-08-06');
  assert.deepEqual(project.tools, ['Adobe Photoshop']);
  assert.equal(project.gallery.length, 3);
  assert.equal(project.liveUrl, null);
  assert.match(project.results, /No sales, conversion-rate, ranking, revenue, client-approval, or marketplace-performance result is claimed/);
});

test('lip-tint draft avoids unsupported commercial and formula claims', () => {
  const { source, project } = behanceCaseStudies[3];
  assert.equal(source.publishedAt, '2025-08-07');
  assert.deepEqual(project.tools, ['Adobe Photoshop']);
  assert.equal(project.gallery.length, 2);
  assert.equal(project.liveUrl, null);
  assert.match(project.results, /formula-validation/);
  assert.match(project.process, /evidence-bounded reading/);
});

test('flagship draft has complete evidence-led case-study fields without invented metrics', () => {
  const { project } = behanceCaseStudies[0];
  assert.ok(project.role);
  assert.ok(project.challenge);
  assert.ok(project.approach);
  assert.ok(project.process);
  assert.ok(project.deliverables.length >= 5);
  assert.ok(project.gallery.length >= 2);
  assert.deepEqual(project.tools, ['Adobe Photoshop']);
  assert.deepEqual(project.resultMetrics, []);
  assert.match(project.results, /No sales, conversion-rate, ranking, or revenue uplift is claimed/);
  assert.match(project.liveUrl, /^https:\/\/www\.amazon\.com\/dp\//);
});

test('every local case-study asset exists and has accessible alt text', async () => {
  for (const { project } of behanceCaseStudies) {
    for (const item of project.gallery) {
      assert.ok(item.alt.trim());
      await access(repoUrl(item.url));
    }
  }
});

test('gallery metadata matches the browser-verified original asset dimensions', () => {
  assert.deepEqual(behanceCaseStudies.slice(0, 4).map(({ project }) => project.gallery.map(({ width, height }) => [width, height])), [
    [[808, 632], [1920, 7040]],
    [[808, 632], [1464, 3600], [600, 2700]],
    [[808, 632], [1464, 3600], [600, 2700]],
    [[808, 632], [1464, 3600]],
  ]);
});

test('ten additional projects preserve owner evidence and archive-first visibility', () => {
  const additions = behanceCaseStudies.slice(4, 14);
  assert.equal(additions.length, 10);
  assert.equal(new Set(additions.map(({ project }) => project.slug)).size, 10);
  for (const { source, project } of additions) {
    assert.equal(source.owner, 'Mahmudul Hassan');
    assert.match(source.evidenceNote, /No client relationship or commercial performance is inferred/);
    assert.equal(project.featured, false);
    assert.equal(project.sliderEnabled, false);
    assert.equal(project.showOnHomepage, false);
    assert.equal(project.liveUrl, null);
    assert.deepEqual(project.resultMetrics, []);
    assert.ok(project.projectBlocks.some(block => block.type === 'GALLERY'));
    assert.match(project.results, /No sales, conversion-rate, ranking, revenue, client-approval, or product-performance result is claimed/);
  }
});

test('seed is draft-first locally, create-only in deployments, and preserves CMS-edited records', async () => {
  const source = await readFile(new URL('./seed-behance-case-studies.mjs', import.meta.url), 'utf8');
  assert.match(source, /PUBLISH_BEHANCE_CASE_STUDIES === 'true'/);
  assert.match(source, /VERCEL_ENV === 'preview'/);
  assert.match(source, /VERCEL_ENV === 'production'/);
  assert.match(source, /production Behance release authorized by the owner on 2026-11-12/);
  assert.match(source, /isPreviewDeployment \|\| isProductionDeployment/);
  assert.match(source, /findUnique\(\{ where: \{ slug: project\.slug \} \}\)/);
  assert.match(source, /an existing CMS record was preserved/);
  assert.doesNotMatch(source, /\.update\(|\.upsert\(/);
});

test('Vercel build seeds the preview-visible case studies after migrations', async () => {
  const pkg = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
  assert.match(pkg.scripts['vercel-build'], /vercel-migrate\.mjs.*seed-creative-tools\.mjs.*seed-behance-case-studies\.mjs.*npm run build/);
});

test('curated work links to its original and displays each board once',async()=>{
  const entries=behanceCaseStudies.slice(14);
  assert.equal(new Set(entries.map(e=>e.source.projectUrl)).size,14);
  for(const {source,project} of entries){
    assert.equal(project.liveUrl,source.projectUrl);
    const images=project.projectBlocks.filter(b=>b.type==='GALLERY').flatMap(b=>b.data.items.map(item=>item.url));
    assert.deepEqual(images,project.gallery.map(item=>item.url));
    assert.ok(!images.includes(project.coverImage));
    await access(repoUrl(project.coverImage));
  }
});

import {stories} from './studio-journal.mjs';
import {publishCollection,demoProjects} from './studio-collection.mjs';

test('studio collection publishes linked stories once and only trashes known demo identities',async()=>{
  const articles=[],projects=[],trash=[],covers=[];
  let marker;
  const tx={
    project:{findUnique:async()=>null,create:async({data})=>{
      projects.push(data);
      return {...data,id:data.slug};
    },updateMany:async({where,data})=>{
      assert.equal(where.deletedAt,null);
      assert.ok(data.deletedAt instanceof Date);
      trash.push(...where.OR);
      return {count:5};
    }},
    content:{findUnique:async()=>null,create:async({data})=>articles.push(data),updateMany:async({where,data})=>{
      assert.match(where.coverImage,/^assets\/demo-/);
      assert.ok(data.coverImage.startsWith('/assets/case-studies/'));
      covers.push(where.slug);
    }},
    activityLog:{findUnique:async()=>marker,create:async({data})=>{marker=data}},
  };
  const run=()=>publishCollection({$transaction:fn=>fn(tx)},behanceCaseStudies,'https://example.org');
  await run();
  await run();
  assert.equal(new Set(articles.map(a=>a.slug)).size,10);
  assert.equal(articles.length,10);
  assert.equal(projects.length,10);
  assert.equal(covers.length,4);
  assert.equal(trash.length,8);
  assert.deepEqual(trash,demoProjects);
  for(const demo of trash){
    assert.ok(demo.title && demo.slug && demo.coverImage.startsWith('assets/demo-'));
    assert.ok(!behanceCaseStudies.some(e=>e.project.slug===demo.slug));
  }
  for(const [i,a] of articles.entries()){
    assert.equal(a.status,'PUBLISHED');
    assert.equal(a.coverImage,projects[i].coverImage);
    assert.equal(a.relatedProjectIds[0],stories[i].projectSlug);
    assert.ok(a.body.includes('https://example.org/work/'+projects[i].slug));
    assert.ok(a.body.split(/\s+/).length>140);
    assert.ok(a.body.includes('## '));
  }
  marker=null;
  tx.project.findUnique=async()=>({status:'DRAFT'});
  await assert.rejects(run,/Review project conflict/);
  assert.equal(trash.length,8);
});
