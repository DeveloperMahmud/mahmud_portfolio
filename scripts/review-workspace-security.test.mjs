import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const read=path=>readFile(new URL(`../${path}`,import.meta.url),'utf8');

test('review schema separates immutable versions, access, comments and decisions',async()=>{
  const schema=await read('prisma/schema.prisma');
  for(const model of ['ReviewWorkspace','ReviewVersion','ReviewAccessToken','ReviewComment','ReviewDecision'])assert.match(schema,new RegExp(`model ${model}`));
  assert.match(schema,/@@unique\(\[workspaceId, version\]\)/);
  assert.match(schema,/tokenHash\s+String\s+@unique/);
  assert.match(schema,/expiresAt\s+DateTime/);
  assert.match(schema,/revokedAt\s+DateTime\?/);
  assert.match(schema,/portalConfig\s+Json\s+@default\("\{\}"\)/);
});

test('client portal progress is additive, validated and editable only while open',async()=>{
  const [migration,contract,admin]=await Promise.all([
    read('prisma/migrations/0028_client_portal_progress/migration.sql'),
    read('src/lib/client-portal.ts'),
    read('src/routes/review-workspaces.ts')
  ]);
  assert.match(migration,/ADD COLUMN "portalConfig" JSONB NOT NULL DEFAULT '\{\}'::jsonb/);
  assert.match(contract,/progress:z\.number\(\)\.int\(\)\.min\(0\)\.max\(100\)/);
  assert.match(contract,/milestones:z\.array\(portalMilestoneSchema\)\.max\(30\)/);
  assert.match(admin,/router\.patch\('\/:id\/portal'/);
  assert.match(admin,/existing\.status!=='OPEN'/);
  assert.match(admin,/CLIENT_PORTAL_PROGRESS_UPDATED/);
});

test('raw token is exchanged for a strict HttpOnly scoped session',async()=>{
  const [access,route,client]=await Promise.all([read('src/lib/review-access.ts'),read('src/routes/public-reviews.ts'),read('portfolio/creative-review.js')]);
  assert.match(access,/httpOnly:true/);assert.match(access,/sameSite:'strict'/);assert.match(access,/path:'\/api\/public\/reviews'/);
  assert.match(route,/tokenHash:hashReviewToken/);assert.match(route,/revokedAt:null/);assert.match(route,/expiresAt:\{gt:new Date\(\)\}/);
  assert.match(client,/location\.hash\.slice\(1\)/);assert.match(client,/history\.replaceState\(null,'',location\.pathname\)/);
});

test('public DTO is redacted and decisions bind to an existing workspace version',async()=>{
  const route=await read('src/routes/public-reviews.ts');
  assert.match(route,/select:\{id:true,title:true,status:true,updatedAt:true,portalConfig:true,versions:/);
  assert.doesNotMatch(route,/select:\{[^}]*tokenHash:true/);
  assert.match(route,/id:parsed\.data\.versionId,workspaceId:access\.token\.workspaceId/);
  assert.match(route,/canDecide/);assert.match(route,/canComment/);
});

test('portal UI exposes only API-backed progress and preserves token hygiene',async()=>{
  const [publicClient,publicHtml,manager]=await Promise.all([
    read('portfolio/creative-review.js'),
    read('portfolio/creative-review.html'),
    read('portfolio/client-portal-admin.js')
  ]);
  assert.match(publicHtml,/data-progress-panel/);
  assert.match(publicClient,/renderProgress\(workspace\.portalConfig\)/);
  assert.match(publicClient,/textContent=item\.label/);
  assert.match(manager,/\/admin\/review-workspaces\/'\+active\.id\+'\/portal/);
  assert.match(manager,/\/admin\/review-workspaces\/'\+active\.id\+'\/tokens/);
  assert.doesNotMatch(manager,/tokenHash/);
});

test('review delivery is public-media-only and public routes set privacy headers',async()=>{
  const [admin,publicRoute,app]=await Promise.all([read('src/routes/review-workspaces.ts'),read('src/routes/public-reviews.ts'),read('src/app.ts')]);
  assert.match(admin,/media\.visibility!=='PUBLIC'/);
  assert.match(admin,/Confidential delivery is not enabled/);
  assert.match(publicRoute,/Cache-Control':'private, no-store/);
  assert.match(publicRoute,/X-Robots-Tag':'noindex,nofollow,noarchive/);
  assert.match(app,/\/api\/public\/reviews',rateLimit/);
  assert.match(app,/Content-Security-Policy/);
});
