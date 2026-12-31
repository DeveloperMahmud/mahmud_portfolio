import test from 'node:test';
import assert from 'node:assert/strict';
import { guides, publishGuides } from './studio-guides.mjs';
import { behanceCaseStudies } from './behance-case-studies.mjs';
import { stories } from './studio-journal.mjs';

test('guide release links real projects, preserves CMS changes and runs only once',async()=>{
  assert.equal(guides.length,16);
  assert.equal(new Set([...stories,...guides].map(x=>x.slug)).size,26);
  const projects=behanceCaseStudies.map(({project},i)=>({...project,id:String(i)}));
  let marker,rows;
  const tx={
    activityLog:{findUnique:()=>marker,create:({data})=>{marker=data}},
    project:{findMany:({where})=>{
      assert.equal(where.visibility,'PUBLIC');
      assert.equal(where.clientOnly,false);
      assert.equal(where.status,'PUBLISHED');
      assert.equal(where.deletedAt,null);
      return projects;
    }},
    content:{createMany:({data,skipDuplicates})=>{
      assert.equal(skipDuplicates,true);
      assert.ok(!rows);
      rows=data;
      return {count:rows.length};
    }}
  };
  const db={$transaction:fn=>fn(tx)};
  for(let n=0;n<2;n++)await publishGuides(db,'https://example.org');
  assert.equal(rows.length,16);
  for(const row of rows){
    assert.ok(row.coverImage && row.body.includes('https://example.org/work/'));
    assert.ok(row.seoDescription.length<=160 && row.seoTitle.length<=65,row.slug);
    assert.ok(row.body.split(/\s+/).length>=135,row.slug);
  }
});
