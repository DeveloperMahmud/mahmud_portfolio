import {stat} from 'node:fs/promises';
import {Router} from 'express';
import rateLimit from 'express-rate-limit';
import {requireRestorePassword} from './auth.js';
import {db} from './db.js';
import {alertsReady,billingReady,billing,localMetrics,saveUsage,snapshot,usageSchema} from './hosting.js';

const router=Router();
const repo='DeveloperMahmud/mahmud_portfolio';
const workflow='offsite-recovery.yml';
const canDispatch=()=>Boolean(process.env.MIGRATION_WORKFLOW_TOKEN&&process.env.NODE_ENV==='production'&&(!process.env.VERCEL_ENV||process.env.VERCEL_ENV==='production'));
router.use((_req,res,next)=>{
  res.set('Cache-Control','private, no-store');
  if(res.locals.currentUser?.role!=='ADMIN')return res.sendStatus(403);
  next();
});
router.get('/',async(_req,res)=>{
  const t=performance.now();
  await db.$queryRaw`SELECT 1`;
  const dbMs=Math.round(performance.now()-t);
  const [media,backup,usage]=await Promise.all([
    db.media.groupBy({by:['provider'],_count:true,_sum:{size:true}}),
    db.backupRecord.findFirst({where:{status:'COMPLETE'},orderBy:{completedAt:'desc'},select:{completedAt:true,expiresAt:true}}),
    snapshot()
  ]);
  const local=await db.media.findMany({where:{provider:'local'},select:{url:true},take:1000});
  let bundled=0;
  for(let i=0;i<local.length;i+=20){
    await Promise.all(local.slice(i,i+20).map(async row=>{
      if(!/^\/assets\/[a-z0-9_./-]+$/i.test(row.url)||row.url.includes('..'))return;
      const file=await stat('portfolio'+row.url).catch(()=>null);
      if(file?.isFile())bundled++;
    }));
  }
  res.json({usage,dbMs,media,backup,bundled,metrics:localMetrics(),billing:billingReady(),
    alerts:alertsReady()&&process.env.HOSTING_ALERTS_ENABLED==='true',
    host:process.env.VERCEL?'Vercel':'Node.js',node:process.version,commit:process.env.VERCEL_GIT_COMMIT_SHA?.slice(0,12),
    workflow:'https://github.com/'+repo+'/actions/workflows/'+workflow,canDispatch:canDispatch(),
    checks:{'Database connection':true,'Blob access token present':!!process.env.BLOB_READ_WRITE_TOKEN,
      'Only Blob media in registry':media.length>0&&media.every(r=>/^(vercel[-_ ]?)?blob$/i.test(r.provider)),
      'Recent unexpired CMS backup':!!backup?.completedAt&&Date.now()-backup.completedAt.getTime()<7*86400000&&(!backup.expiresAt||+backup.expiresAt>Date.now()),
      'Workflow trigger configured':canDispatch(),'Scheduler secret present':!!process.env.CRON_SECRET,
      'Session secret present':!!process.env.JWT_SECRET}});
});
router.post('/snapshot',async(req,res)=>{
  const parsed=usageSchema.safeParse(req.body);
  if(!parsed.success||!Object.keys(parsed.data).length)return res.status(400).json({error:'Enter at least one valid reading and its limit.'});
  await saveUsage(parsed.data,'Manual reading');
  res.json({saved:true});
});
router.post('/sync',rateLimit({limit:4,windowMs:60000}),async(_req,res)=>{
  try{await saveUsage(await billing(),'Vercel · 30 days');res.json({saved:true})}
  catch{res.status(502).json({error:'No compatible data. Check billing permissions, product units and team. Previous readings retained.'})}
});
router.post('/package',rateLimit({limit:3,windowMs:900000}),requireRestorePassword,async(_req,res)=>{
  if(!canDispatch())return res.status(409).json({error:'Configure the workflow token in production first.'});
  const result=await fetch('https://api.github.com/repos/'+repo+'/actions/workflows/'+workflow+'/dispatches',{
    method:'POST',headers:{Authorization:'Bearer '+process.env.MIGRATION_WORKFLOW_TOKEN,Accept:'application/vnd.github+json','Content-Type':'application/json'},
    body:JSON.stringify({ref:'main'}),redirect:'error',signal:AbortSignal.timeout(10000)
  });
  if(!result.ok)return res.status(502).json({error:'GitHub rejected the request. Check workflow permissions.'});
  await db.activityLog.create({data:{action:'MIGRATION_REQUEST',entity:'Hosting',label:'Requested encrypted recovery package'}});
  res.status(202).json({queued:true});
});
export default router;
