import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {posix,resolve} from 'node:path';
import {createHash} from 'node:crypto';

const root=fileURLToPath(new URL('../',import.meta.url));
const read=file=>readFileSync(resolve(root,file),'utf8');
const list=folder=>readdirSync(resolve(root,folder));
const records=['SESSION_HANDOFF','IMPLEMENTATION_CHECKLIST','PROJECT_PROGRESS','IMPLEMENTATION_LOG'].map(name=>'.codex/'+name+'.md');
const map=read('docs/SYSTEM_MAP.md');
const current=file=>records.includes(file)?read(file).split(/^---\r?$/m)[0]:read(file);
const links=file=>[...current(file).matchAll(/\]\(([^)]+)\)/g)].map(match=>match[1]);

test('documentation entry points resolve with case-sensitive paths and stable anchors',t=>{
  let checked=0;
  for(const file of ['README.md','AGENTS.md','CLAUDE.md','docs/INDEX.md','docs/DEVELOPMENT.md','docs/SYSTEM_MAP.md','docs/PRODUCTION_SETUP_BN.md',...records]){
    for(const href of links(file)){
      if(/^https?:\/\//.test(href))continue;
      const [path,anchor]=href.split('#');
      const target=path?posix.join(posix.dirname(file),path):file;
      let dir='.';
      for(const part of target.split('/').filter(Boolean)){
        assert.ok(part!=='..'&&list(dir).includes(part),file+' has a missing or mis-cased link '+href);
        dir=posix.join(dir,part);
      }
      if(anchor)assert.ok(read(target).includes('id="'+anchor+'"'),file+' has an unresolved fragment '+href);
      checked++;
    }
  }
  t.diagnostic(checked+' local links checked');
});

test('the hub lists the guides and all recovery records',()=>{
  const targets=links('docs/INDEX.md').map(href=>href.split('#')[0]);
  for(const name of list('docs').filter(name=>name.endsWith('.md')&&name!=='INDEX.md')){
    assert.ok(targets.includes(name),'Add '+name+' to the documentation hub');
  }
  for(const path of records){
    assert.ok(targets.includes('../'+path),path);
    assert.ok(read('AGENTS.md').includes(path),path);
  }
  assert.ok(read('README.md').includes('(docs/INDEX.md)'));
  assert.ok(read('CLAUDE.md').includes('(AGENTS.md)'));
});

test('system map covers the Prisma models and route modules',t=>{
  const models=[...read('prisma/schema.prisma').matchAll(/^model\s+(\w+)\s*\{/gm)].map(m=>m[1]);
  const section=map.split('id="database"')[1].split('id="integrations"')[0];
  const mapped=[...section.matchAll(/\x60(\w+)\x60/g)].map(m=>m[1]);
  assert.deepEqual(mapped.sort(),models.sort());
  const routes=list('src/routes').filter(file=>file.endsWith('.ts'));
  const api=map.split('id="api"')[1].split('id="database"')[0];
  for(const path of routes)assert.ok(api.includes('(../src/routes/'+path+')'),'Document route '+path);
  t.diagnostic(models.length+' models and '+routes.length+' routers');
});

test('repository master specification matches the recorded LF checksum',()=>{
  const spec=read('docs/MAHMUD_CODEX_MASTER_IMPLEMENTATION_INSTRUCTIONS_V2.md').replace(/\r\n/g,'\n');
  const hash=createHash('sha256').update(spec).digest('hex');
  assert.ok(current('.codex/PROJECT_PROGRESS.md').includes(hash),'Review specification changes and update the current checksum: '+hash);
});
