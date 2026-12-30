import {test} from 'node:test';
import assert from 'node:assert/strict';
import {seoAuditFilters,socialImage,robotsText,replaceHead} from '../dist/src/lib/seo.js';

const origin='https://example.test';
test('social image precedence and URL validation',()=>{
  const ctx={origin,settings:{defaultOgImage:'/cms.jpg'}};
  assert.equal(socialImage(ctx,'/custom.png','/cover.jpg'),origin+'/custom.png');
  assert.equal(socialImage(ctx,' ','assets/cover.webp'),origin+'/assets/cover.webp');
  assert.equal(socialImage(ctx,'https://cdn.example.test/img.jpg?size=2'),'https://cdn.example.test/img.jpg?size=2');
  for(const invalid of [42,'javascript:alert(1)','data:image/png,abc','https://name:secret@example.test/img','//external.test/img','/share/token','/api/admin/image','/demo.SVG?cache=1']){
    assert.equal(socialImage(ctx,invalid),origin+'/cms.jpg');
  }
  assert.equal(socialImage({origin,settings:null}),origin+'/assets/portfolio-share.jpg');
  assert.equal(replaceHead('<head></head>','<title>$&</title>'),'<head><title>$&</title></head>');
});
test('crawler overrides retain exclusions and canonical sitemap origin',()=>{
  const groups=robotsText(origin,{oaiSearchBot:false,gptBot:true}).split('\n\n');
  assert.equal(groups[1],'User-agent: OAI-SearchBot\nDisallow: /');
  for(const group of [groups[0],groups[2],groups[3]]){
    assert.ok(group.includes('Disallow: /admin.html'));
    assert.ok(group.includes('Disallow: /share/'));
  }
  assert.equal(groups[4].trim(),'Sitemap: '+origin+'/sitemap.xml');
});

test('SEO Health excludes trashed and future items while retaining project privacy filters',()=>{
  const now=new Date('2026-12-30T00:00:00Z');
  const {projects,content}=seoAuditFilters(now);
  for(const where of [projects,content]){
    assert.equal(where.deletedAt,null);
    assert.equal(where.status,'PUBLISHED');
    assert.deepEqual(where.OR,[{scheduledAt:null},{scheduledAt:{lte:now}}]);
  }
  assert.equal(projects.visibility,'PUBLIC');
  assert.equal(projects.clientOnly,false);
});
