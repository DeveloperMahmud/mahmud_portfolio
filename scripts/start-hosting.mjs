import {accessSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const cwd=fileURLToPath(new URL('../',import.meta.url));
const steps=[
  ['build','portfolio'],
  ['run','--rm','portfolio','node','--input-type=module','-e',"import {validateEnvironment} from './dist/src/lib/env.js'; validateEnvironment()"],
  ['run','--rm','portfolio','npm','run','prisma:deploy'],
  ['up','-d','--wait','portfolio']
];
const deploy=process.argv.length===3&&process.argv[2]==='--deploy';
if(!deploy)console.log('Preview only. Confirm .env.hosting points at the restored target before using --deploy.');
else accessSync(new URL('../.env.hosting',import.meta.url));
for(const args of steps){
  console.log('docker compose',...args);
  if(!deploy)continue;
  const run=spawnSync('docker',['compose',...args],{cwd,stdio:'inherit'});
  if(run.status!==0){
    console.error('Deployment stopped. Check Docker Compose and the target configuration.');
    process.exit(run.status||1);
  }
}
if(deploy)console.log('Check http://127.0.0.1:8787/health before changing the reverse proxy.');
