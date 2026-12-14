import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import ts from 'typescript';
import {Prisma} from '@prisma/client';
import {z} from 'zod';
import * as helpers from '../dist/src/lib/backup-restore.js';
import {safeSnapshot} from '../dist/src/lib/revisions.js';

// Exercise the actual handlers against a deliberately isolated in-memory catalog.
async function backupFixture(){
  const source=await readFile(new URL('../src/routes/operations.ts',import.meta.url),'utf8');
  const definitions=source.slice(source.indexOf('const FORMAT='),source.indexOf("router.get('/health'"));
  const routes=source.slice(source.indexOf("router.get('/backups/:id/download'"),source.indexOf("router.get('/revisions'"));
  const js=ts.transpileModule(definitions+routes,{compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText;
  const project={id:'p1',slug:'sample',title:'Original',gallery:[{url:'/a'},{url:'/b'}]};
  const records=[];
  const empty={findMany:async()=>[],count:async()=>0};
  const db=new Proxy({
    project:{findMany:async()=>[project],findUnique:async()=>project,count:async()=>1},
    backupRecord:{
      create:async({data})=>{
        // Simulate JSONB changing key order at every nesting level.
        const row=JSON.parse(JSON.stringify(data,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)
          ?Object.fromEntries(Object.entries(v).reverse()):v));
        row.id=String(records.length);
        row.createdAt=new Date();
        row.expiresAt=new Date(row.expiresAt);
        records.push(row);
        return row;
      },
      findUnique:async({where})=>records[Number(where.id)]
    },
    activityLog:{create:async()=>({})},
    $transaction:async fn=>fn(db)
  },{get:(target,key)=>target[key]??empty});
  const handlers=new Map();
  const register=(name,fn)=>handlers.set(name,fn);
  const scope={...helpers,router:{get:register,post:register},db,Prisma,z,safeSnapshot,featureEnabled:async()=>true};
  new Function(...Object.keys(scope),js)(...Object.values(scope));
  async function request(path,body={},id=''){
    let status=200,value;
    const response={locals:{},status(code){status=code;return this},setHeader(){},json(v){value=v},send(v){value=JSON.parse(v)}};
    await handlers.get('/backups/'+path)({body,params:{id}},response);
    return {status,value};
  }
  return {request,records};
}

test('export, validate, skip-existing restore and revalidate a reordered pre-restore download',async()=>{
  const {request,records}=await backupFixture();
  const {value:backup}=await request('export');
  const {checksum,...unsigned}=backup;
  assert.equal(createHash('sha256').update(JSON.stringify(unsigned)).digest('hex'),checksum,'older v2 readers can still verify a new export');
  assert.equal((await request('validate',backup)).value.valid,true);
  const restore=()=>request('restore',{backup,mode:'SKIP_EXISTING',confirmation:'RESTORE VALIDATED BACKUP'});
  const {value:result}=await restore();
  assert.equal(result.skipped.projects,1);
  assert.equal(result.updated.projects,0);
  const {value:recovery}=await request(':id/download',{},result.preRestoreBackupId);
  assert.equal(recovery.checksum,result.preRestoreChecksum);
  assert.equal((await request('validate',recovery)).value.valid,true);
  const before=records.length;
  backup.data.projects[0].title='Modified';
  assert.equal((await restore()).status,400);
  assert.equal(records.length,before);
});
