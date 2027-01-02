import type {RequestHandler} from 'express';
import {z} from 'zod';
import {db} from './db.js';

const meter=z.object({used:z.number().nonnegative().finite().max(1e12),limit:z.number().positive().finite().max(1e12)});
export const usageSchema=z.object({cpu:meter.optional(),transfer:meter.optional(),storage:meter.optional(),hitRate:z.number().min(0).max(100).optional()});
export type Usage=z.infer<typeof usageSchema>;
export const band=(m:z.infer<typeof meter>)=>[95,85,70].find(n=>m.used*100>=m.limit*n)??0;
const id='hosting-meter';
const samples=new Map<string,{hits:number;elapsed:number;bots:number}>();
const since=new Date();
export const measure:RequestHandler=(req,res,next)=>{
  const start=performance.now();
  const bot=/bot\b|crawler|spider|GPTBot|PerplexityBot/i.test(req.get('user-agent')??'');
  const api=req.path.startsWith('/api/');
  res.once('finish',()=>{
    // Never collect URLs, queries, tokens or user agents.
    const template=typeof req.route?.path==='string'?req.route.path:'other';
    const key=(api?'API ':'Web ')+req.method+' '+template;
    if(samples.size>=180&&!samples.has(key))return;
    const slot=samples.get(key)??{hits:0,elapsed:0,bots:0};
    slot.hits++;slot.elapsed+=performance.now()-start;if(bot)slot.bots++;
    samples.set(key,slot);
  });
  next();
};
export function localMetrics(){
  const cpu=process.cpuUsage();
  const rows=[...samples].map(([route,row])=>({route,...row}));
  return {since,cpuSeconds:(cpu.user+cpu.system)/1e6,hits:rows.reduce((n,r)=>n+r.hits,0),bots:rows.reduce((n,r)=>n+r.bots,0),
    routes:rows.filter(r=>r.route.startsWith('API ')).sort((a,b)=>b.elapsed-a.elapsed).slice(0,8)};
}
export const billingReady=()=>Boolean(process.env.VERCEL_BILLING_TOKEN&&process.env.VERCEL_TEAM_ID);
export const alertsReady=()=>Boolean(process.env.OPS_ALERT_EMAIL&&process.env.RESEND_API_KEY&&process.env.RESEND_FROM_EMAIL);
export async function snapshot(){
  const row=await db.systemCheck.findUnique({where:{id}});
  return {usage:usageSchema.parse(row?.metadata??{}),source:row?.message,at:row?.checkedAt};
}
export function parseCharges(lines:string,limits:Usage){
  const usage:Usage={};
  for(const line of lines.split('\n')){
    if(!line.trim())continue;
    const item=JSON.parse(line);
    if(item.ConsumedQuantity==null||item.ConsumedQuantity===''||(item.ChargeCategory&&item.ChargeCategory!=='Usage'))continue;
    const product=String(item.ChargeDescription||item.SkuId||'').toLowerCase();
    const unit=String(item.ConsumedUnit||'').toLowerCase();
    const qty=Number(item.ConsumedQuantity);
    if(!Number.isFinite(qty)||qty<0)continue;
    const key=/active[ _-]?cpu/.test(product)&&/^(hours?|hrs?|h|cpu-hrs?)$/.test(unit)?'cpu':
      /^fast data transfer\b/.test(product)&&unit==='gb'?'transfer':null;
    if(!key||!limits[key])continue;
    usage[key]={limit:limits[key]!.limit,used:(usage[key]?.used??0)+qty};
  }
  if(!Object.keys(usage).length)throw Error('No matching usage rows');
  return usageSchema.parse(usage);
}
export async function billing(){
  if(!billingReady())throw Error('Not configured');
  const to=new Date(),from=new Date(+to-30*86400000);
  const params=new URLSearchParams({teamId:process.env.VERCEL_TEAM_ID!,from:from.toISOString(),to:to.toISOString()});
  const response=await fetch('https://api.vercel.com/v1/billing/charges?'+params,{headers:{Authorization:'Bearer '+process.env.VERCEL_BILLING_TOKEN},signal:AbortSignal.timeout(10000),redirect:'error'});
  if(!response.ok)throw Error('Provider unavailable');
  const {usage}=await snapshot();
  return parseCharges(await response.text(),{cpu:usage.cpu??{used:0,limit:4},transfer:usage.transfer??{used:0,limit:100}});
}
export async function saveUsage(usage:Usage,source:string){
  const data={service:'Hosting usage',status:'RECORDED',checkedAt:new Date(),metadata:usage,message:source};
  await db.systemCheck.upsert({where:{id},create:{id,...data},update:data});
}
export function freshManualReading(row:Awaited<ReturnType<typeof snapshot>>,now=Date.now()){
  if(row.source!=='Manual reading'||!row.at)return false;
  const age=now-row.at.getTime();
  return age>=0&&age<86400000;
}
export function quotaWarnings(usage:Usage){
  return (['cpu','transfer'] as const).flatMap(key=>{
    const value=usage[key];
    if(!value||!band(value))return [];
    const unit=key==='cpu'?'h':'GB';
    return [(key==='cpu'?'Active CPU':'Fast data transfer')+' ≥ '+band(value)+'% ('+(value.used*100/value.limit).toFixed(1)+'%, '+value.used+' / '+value.limit+' '+unit+')'];
  });
}
export async function dailyHosting(){
  const sync=billingReady();
  const notify=alertsReady()&&process.env.HOSTING_ALERTS_ENABLED==='true';
  if(!sync&&!notify)return;
  let usage:Usage,source:string;
  if(sync){
    usage=await billing();
    source='Vercel · 30 days';
    await saveUsage(usage,source);
  }else{
    const row=await snapshot();
    if(!freshManualReading(row))return;
    usage=row.usage;
    source='Manual reading recorded '+row.at!.toISOString();
  }
  const issues=quotaWarnings(usage);
  if(!issues.length||!notify)return;
  const response=await fetch('https://api.resend.com/emails',{method:'POST',signal:AbortSignal.timeout(5000),
    headers:{Authorization:'Bearer '+process.env.RESEND_API_KEY,'Content-Type':'application/json','Idempotency-Key':'hosting-'+new Date().toISOString().slice(0,10)},
    body:JSON.stringify({from:process.env.RESEND_FROM_EMAIL,to:[process.env.OPS_ALERT_EMAIL],subject:'Portfolio hosting usage',text:source+'\n'+issues.join('\n')+'\nCheck Vercel team usage for the last 30 days.'})});
  if(!response.ok)throw Error('Alert unavailable');
}
