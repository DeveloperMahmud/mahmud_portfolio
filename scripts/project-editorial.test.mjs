import test from 'node:test';
import assert from 'node:assert/strict';
import {planEditorial,publishEditorial} from './publish-project-editorial.mjs';
import {behanceCaseStudies} from './behance-case-studies.mjs';
const rows=behanceCaseStudies.map(({project})=>({...project,id:project.slug}));
test('28 distinct stories with accurate image references and three other projects each',()=>{
  const plan=planEditorial(rows);
  assert.equal(plan.length,28);
  for(const key of ['seoTitle','seoDescription','sliderImageAlt','approach','challenge','results'])
    assert.equal(new Set(plan.map(({data})=>data[key])).size,28,key);
  for(const {row,data} of plan){
    assert.ok(data.seoTitle.length<=60 && data.seoDescription.length<=160,row.slug);
    assert.equal(new Set([row.id,...data.relatedProjectIds]).size,4,row.slug);
    assert.deepEqual(data.gallery.map(i=>i.url),row.gallery.map(i=>i.url));
    assert.equal(data.projectBlocks.length,row.projectBlocks.length+1);
  }
});
test('abort the whole plan if a project is missing or edited',()=>{
  assert.throws(()=>planEditorial(rows.slice(1)),/Missing/);
  assert.throws(()=>planEditorial([{...rows[0],challenge:'CMS edit'},...rows.slice(1)]),/Review/);
});
test('one snapshot before each update, no replay after completion',async()=>{
  const revisions=[],writes=[];
  let done=false;
  const tx={activityLog:{findUnique:()=>done,create:()=>{done=true}},
    project:{findMany:()=>rows,update:({where})=>{assert.equal(revisions.at(-1),where.id);writes.push(where.id)}}};
  for(let i=0;i<2;i++)await publishEditorial(tx,(_,type,id)=>revisions.push(id));
  assert.deepEqual(writes,revisions);
  assert.equal(writes.length,28);
});
