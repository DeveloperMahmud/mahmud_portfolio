import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { safeSnapshot } from '../dist/src/lib/revisions.js';
import { redact } from '../dist/src/lib/monitoring.js';
import { assertMatchingIdentity, normalizeBackupRow, restoreUpdateData } from '../dist/src/lib/backup-restore.js';

test('backup/revision snapshots remove secret-bearing fields',()=>{
  const snapshot=safeSnapshot({title:'Safe',password:'hidden',jwtToken:'hidden',nested:{apiKey:'hidden',body:'kept'},createdAt:new Date('2026-01-02T03:04:05Z')});
  assert.equal(snapshot.title,'Safe');assert.equal(snapshot.password,undefined);assert.equal(snapshot.jwtToken,undefined);assert.equal(snapshot.nested.apiKey,undefined);assert.equal(snapshot.nested.body,'kept');assert.equal(snapshot.createdAt,'2026-01-02T03:04:05.000Z');
});

test('monitoring context redacts private and credential fields',()=>{
  const value=redact({authorization:'Bearer abc',cookie:'session=abc',email:'person@example.com',message:'private inquiry',path:'/api/example',nested:{secret:'x'}});
  assert.equal(value.authorization,'[redacted]');assert.equal(value.cookie,'[redacted]');assert.equal(value.email,'[redacted]');assert.equal(value.message,'[redacted]');assert.equal(value.path,'/api/example');assert.equal(value.nested.secret,'[redacted]');
});

test('operations migration is additive',async()=>{
  const sql=await fs.readFile(new URL('../prisma/migrations/0019_operations_reliability/migration.sql',import.meta.url),'utf8');
  assert.match(sql,/CREATE TABLE "ContentRevision"/);assert.match(sql,/ALTER TABLE "Project" ADD COLUMN/);assert.doesNotMatch(sql,/\b(DROP TABLE|TRUNCATE|DELETE FROM)\b/i);
});

test('secure preview carries crawler and cache protections',async()=>{
  const app=await fs.readFile(new URL('../src/app.ts',import.meta.url),'utf8');const html=await fs.readFile(new URL('../portfolio/preview.html',import.meta.url),'utf8');
  assert.match(app,/noindex,nofollow,noarchive/);assert.match(app,/private, no-store/);assert.match(html,/name="robots" content="noindex,nofollow,noarchive"/);
});

test('publish checklist is read-only and exposes project plus content safety checks',async()=>{
  const route=await fs.readFile(new URL('../src/routes/operations.ts',import.meta.url),'utf8');
  const admin=await fs.readFile(new URL('../portfolio/admin-publish-checklist.js',import.meta.url),'utf8');
  assert.match(route,/router\.get\('\/publish-checklist'/);
  assert.match(route,/projectPublishIssues/);
  assert.match(route,/contentPublishIssues/);
  assert.match(route,/read-only/);
  assert.match(admin,/RUN CHECK/);
  assert.match(admin,/never edits or unpublishes/);
});

test('Neon migration sessions stay on the configured branch and preserve TLS and credentials',async()=>{
  const {migrationConnection}=await import('./migration-connection.mjs');
  const pooled='postgresql://user:p%40ss@ep-preview-12-pooler.c-7.us-east-2.aws.neon.tech:5432/preview?sslmode=require&pgbouncer=true&schema=public&channel_binding=require';
  const direct=migrationConnection(pooled);
  assert.equal(direct,pooled.replace('-pooler.','.').replace('pgbouncer=true&',''));
  for(const raw of [undefined,'bad-url',direct,pooled.replace('neon.tech','neon.tech.example.org'),'postgresql://localhost/test']){
    assert.equal(migrationConnection(raw),raw);
  }
});

test('Vercel migration retries advisory-lock contention without disabling database safety',async()=>{
  const source=await fs.readFile(new URL('./vercel-migrate.mjs',import.meta.url),'utf8');
  assert.match(source,/MIGRATION_MAX_ATTEMPTS/);
  assert.match(source,/bounded backoff and jitter/);
  assert.match(source,/P1002\[\\s\\S\]\*advisory lock/);
  assert.match(source,/P1001|P1002|P1008|P1017/);
  assert.match(source,/transiently unavailable/);
  assert.match(source,/attemptTimeoutMs/);
  assert.doesNotMatch(source,/PRISMA_SCHEMA_DISABLE_ADVISORY_LOCK/);
});

test('generic revision tools compare and restore Page Studio drafts without overwriting live snapshots',async()=>{
  const route=await fs.readFile(new URL('../src/routes/operations.ts',import.meta.url),'utf8');
  assert.match(route,/revision\.resourceType==='HOMEPAGE_STUDIO'/);
  assert.match(route,/rev\.resourceType==='CUSTOM_PAGE'/);
  assert.match(route,/studioBlocksSchema\.parse/);
  assert.match(route,/snapshotState\.published\|\|snapshotState\.draft/);
  assert.match(route,/next=\{\.\.\.currentState,draft:/);
  assert.doesNotMatch(route,/HOMEPAGE_STUDIO'[\s\S]{0,900}live:false/);
});

test('backup restore helpers normalize dates and protect immutable identity',()=>{
  const row={id:'source-id',slug:'example',scheduledAt:'2026-11-02T12:00:00.000Z',deletedAt:null,createdAt:'2026-01-01T00:00:00.000Z',updatedAt:'2026-01-02T00:00:00.000Z'};
  const normalized=normalizeBackupRow(row);
  assert.ok(normalized.scheduledAt instanceof Date);
  assert.equal(normalized.deletedAt,null);
  const update=restoreUpdateData(row);
  assert.equal(update.id,undefined);assert.equal(update.createdAt,undefined);assert.equal(update.updatedAt,undefined);assert.equal(update.slug,'example');
  assert.throws(()=>assertMatchingIdentity('projects',row,{id:'destination-id'}),/different id/);
});

test('portable restore is private-aware, atomic and mode-consistent',async()=>{
  const route=await fs.readFile(new URL('../src/routes/operations.ts',import.meta.url),'utf8');
  const restore=route.slice(route.indexOf("router.post('/backups/restore'"),route.indexOf("router.get('/revisions'"));
  assert.match(restore,/portableSnapshot\(validation\.includesPrivateData\)/);
  assert.match(restore,/includesPrivateData:validation\.includesPrivateData/);
  assert.match(restore,/db\.\$transaction\(async tx=>/);
  assert.match(restore,/existing&&p\.data\.mode==='SKIP_EXISTING'/);
  assert.match(restore,/restore\('pageTaxonomyAssignments'/);
  assert.match(restore,/rolledBack:true/);
  assert.doesNotMatch(restore,/await db\.project\.(upsert|update|create)/);
});

test('recovery operations distinguish portable data, provider snapshots, media and application code',async()=>{
  const route=await fs.readFile(new URL('../src/routes/operations.ts',import.meta.url),'utf8');
  const admin=await fs.readFile(new URL('../portfolio/admin-operations.js',import.meta.url),'utf8');
  assert.match(route,/router\.get\('\/backups\/recovery-guide'/);
  assert.match(route,/Database provider/);
  assert.match(route,/Media files/);
  assert.match(route,/Application code/);
  assert.match(route,/Never rehearse against production/);
  assert.match(admin,/DOWNLOAD RECOVERY GUIDE/);
  assert.match(admin,/STORE SAME-DATABASE COPY/);
  assert.match(admin,/Validation is read-only/);
});

test('health distinguishes internal incident monitoring from the optional external adapter',async()=>{
  const route=await fs.readFile(new URL('../src/routes/operations.ts',import.meta.url),'utf8');
  assert.match(route,/PRODUCTION_ERROR_MONITORING_ENABLED/);
  assert.match(route,/Internal incident storage is enabled/);
  assert.match(route,/external Sentry adapter/);
});
