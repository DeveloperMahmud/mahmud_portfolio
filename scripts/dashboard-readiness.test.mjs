import assert from 'node:assert/strict';
import test from 'node:test';
import {dashboardMediaTotals,dashboardReadiness,dashboardUtcRanges} from '../dist/src/lib/dashboard-readiness.js';

const ready={
  homepage:{initialized:true,published:true,draftMatchesPublished:true},
  skills:{total:8,visible:7},
  navigation:{enabled:true,total:6},
  seo:{initialized:true,metadataComplete:true,canonicalOrigin:true},
  projects:{published:4,drafts:0,metadataIssues:0}
};

test('dashboard readiness exposes stable actions and passes only proved checks',()=>{
  const groups=dashboardReadiness(ready);
  assert.deepEqual(groups.map(group=>group.action),['homepage-studio','skills','production-navigation','seo','projects']);
  assert.equal(groups.flatMap(group=>group.checks).every(check=>check.pass===true),true);
});

test('dashboard periods use complete UTC calendar days and exclude the future',()=>{
  const range=dashboardUtcRanges(new Date('2026-12-07T18:45:00+06:00'));
  assert.equal(range.currentSince.toISOString(),'2026-11-08T00:00:00.000Z');
  assert.equal(range.previousSince.toISOString(),'2026-10-09T00:00:00.000Z');
  assert.equal(range.nextUtc.toISOString(),'2026-12-08T00:00:00.000Z');
});

test('dashboard readiness identifies concrete CMS work without inventing a percentage',()=>{
  const groups=dashboardReadiness({...ready,
    homepage:{initialized:true,published:true,draftMatchesPublished:false},
    skills:{total:0,visible:0},
    navigation:{enabled:false,total:0},
    seo:{initialized:true,metadataComplete:false,canonicalOrigin:false},
    projects:{published:0,drafts:2,metadataIssues:1}
  });
  const failures=groups.flatMap(group=>group.checks.filter(check=>check.pass===false).map(check=>`${group.action}:${check.label}`));
  assert.equal(failures.length,10);
  assert.ok(failures.includes('homepage-studio:The draft differs from the published layout'));
  assert.ok(failures.includes('production-navigation:Production navigation is disabled'));
  assert.ok(failures.includes('seo:Canonical origin is missing'));
  assert.ok(failures.includes('projects:Project drafts are waiting for review'));
  const inactive=dashboardReadiness({...ready,homepage:{initialized:true,published:false,draftMatchesPublished:false}});
  assert.deepEqual(inactive[0].checks.filter(c=>!c.pass).map(c=>c.label),[
    'No published Studio layout is live','Review the draft before going live'
  ]);
  assert.ok(failures.some(label=>label.startsWith('homepage-studio:')));
  assert.ok(failures.some(label=>label.startsWith('projects:')));
});

test('maintenance dashboard keeps role protection, period comparison and honest diagnostics',async()=>{
  const route=await import('node:fs/promises').then(fs=>fs.readFile('src/routes/maintenance.ts','utf8'));
  assert.match(route,/role !== 'ADMIN' && role !== 'MODERATOR'/);
  assert.match(route,/previousInquiries/);
  assert.match(route,/dashboardUtcRanges\(now\)/);
  assert.match(route,/createdAt:\{gte:since,lt:nextUtc\}/);
  assert.match(route,/where:visibleJournal/);
  assert.match(route,/scheduledAt:\{lte:now\}/);
  assert.doesNotMatch(route,/content\.count\(\{where:\{[^}]*type:/);
  assert.doesNotMatch(route,/overall:.*'HEALTHY'/);
  assert.match(route,/published30d:null/);
  assert.match(route,/trackedPublications30d:publicationEvents.length/);
  assert.match(route,/lastTest:emailTest/);
  const writes=await import('node:fs/promises').then(fs=>fs.readFile('src/routes/admin.ts','utf8'));
  assert.match(writes,/existing.status!=='PUBLISHED'&&project.status==='PUBLISHED'/);
  assert.ok(writes.includes('await recordUploadFailure()'));
  assert.match(route,/available:null/);
  assert.match(route,/Credential configuration is reported separately from service availability/);
  assert.match(route,/failedUploads:uploadFailures/);
  assert.match(route,/Only recorded server upload/);
  assert.match(route,/db\.media\.groupBy\(\{by:\['provider','mimeType'\],_count:\{_all:true\},_sum:\{size:true\}/);
  assert.match(route,/dashboardMediaTotals\(mediaGroups\)/);
  assert.match(route,/projectGalleryRows/);
  assert.match(route,/contentGalleryRows/);
  assert.match(route,/MEDIA_STORAGE_QUOTA_BYTES/);
  assert.match(route,/process\.memoryUsage\(\)/);
  assert.match(route,/Host CPU, network saturation and CDN cache-hit data are not exposed/);
  const dashboard=await import('node:fs/promises').then(fs=>fs.readFile('portfolio/admin-dashboard.js','utf8'));
  assert.match(dashboard,/function renderCapacity\(state\)/);
  assert.match(dashboard,/quota not configured/);
  assert.match(dashboard,/Capacity snapshot/);
  assert.doesNotMatch(dashboard,/Server pressure[^<]*healthy/i);
});

test('dashboard derives image counts and provider storage from one grouped result',()=>{
  const row=(provider,mimeType,n,size)=>({provider,mimeType,_count:{_all:n},_sum:{size}});
  assert.deepEqual(dashboardMediaTotals([]),{records:0,images:0,bytes:0,providers:[]});
  assert.deepEqual(dashboardMediaTotals([
    row('local','image/png',4,320),row('blob','image/jpeg',2,100),
    row('local','application/pdf',1,60),row('blob','video/mp4',1,null)
  ]),{records:8,images:6,bytes:480,providers:[
    {name:'local',records:5,bytes:380},{name:'blob',records:3,bytes:100}
  ]});
});
