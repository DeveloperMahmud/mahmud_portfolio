import {appendFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {postgresEnv,run} from './offsite-backup-lib.mjs';

export function backupPlan(mode, manual, now=new Date()){
  if(manual)return {due:true,retention:30};
  if(!['daily','weekly','manual'].includes(mode))throw Error('Unknown off-site backup frequency');
  const sunday=new Date(+now+6*3600000).getUTCDay()===0;
  return {due:mode==='daily'||(mode==='weekly'&&sunday),retention:mode==='daily'?7:30};
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const manual=process.env.GITHUB_EVENT_NAME==='workflow_dispatch';
  let mode='daily';
  {
    const env=postgresEnv(process.env.DATABASE_URL);
    env.PGOPTIONS='-c default_transaction_read_only=on -c statement_timeout=10000';
    const query=`SELECT coalesce((SELECT status FROM public."SystemCheck" WHERE id='offsite-frequency'),'daily')`;
    const result=await run('psql',['-X','--no-password','-Atqc',query],{env,capture:true})
      .catch(()=>{throw Error('Cannot read CMS backup schedule. Check PostgreSQL access.')});
    mode=result.stdout.trim();
  }
  const {due,retention}=backupPlan(mode,manual);
  await appendFile(process.env.GITHUB_OUTPUT,'due='+due+'\nretention='+retention+'\n');
  console.log(due?'Recovery package requested':'No package due under CMS schedule');
}
