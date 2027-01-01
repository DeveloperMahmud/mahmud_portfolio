import test from 'node:test';
import assert from 'node:assert/strict';
import {relatedProjects} from '../dist/src/lib/related-projects.js';
const row=(id,category='Brand',service='Identity')=>({id,slug:id,title:id,category,service,coverImage:null});

test('related work prioritizes matches, respects CMS order for ties and omits current and next',()=>{
  const current=row('current');
  const pool=[current,row('next'),row('a','Web'),row('b','Brand',null),row('c',' BRAND ','identity'),row('d'),row('other','Web','UX')];
  assert.deepEqual(relatedProjects(current,pool,'next').map(p=>p.slug),['c','d','b']);
  assert.deepEqual(relatedProjects(current,[pool[2],pool[6]]),[{slug:'a',title:'a',category:'Web',coverImage:null}]);
});
test('empty services and categories do not match by accident',()=>{
  assert.deepEqual(relatedProjects(row('one','',null),[row('two',' ',null)]),[]);
});

test('explicit links keep their order and exclude unpublished or next projects',()=>{
  const page={...row('current'),relatedProjectIds:['hidden','next','y','z']};
  assert.deepEqual(relatedProjects(page,[row('fallback'),row('next'),row('z'),row('y','Web','UX')],'next').map(p=>p.slug),['y','z','fallback']);
});
