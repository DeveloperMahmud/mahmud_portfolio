import { Router, type Request } from 'express';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import ExcelJS from 'exceljs';
import { db } from '../lib/db.js';
import { requireAuth } from '../lib/auth.js';
import { featureEnabled } from '../lib/feature-flags.js';
import { compareWindows, distinct, storageAvailability, type WindowCounts } from '../lib/monitor-metrics.js';

const publicAnalytics = Router();
const adminAnalytics = Router();
adminAnalytics.use(requireAuth);

const eventTypes = ['ask_mh_reply','page_view','project_view','cta_click','contact_view','form_start','inquiry_submit_success','external_project_click','slider_project_open','featured_slider_view','featured_slider_change','featured_slider_project_open','project_next_click','social_link_click','download_cv','presentation_open','presentation_step_advance','tool_card_view','tool_detail_open','tool_demo_open','tool_live_open','recruiter_cta','engagement'] as const;
const eventSchema = z.object({
  eventType: z.enum(eventTypes),
  path: z.string().min(1).max(500),
  pageTitle: z.string().max(180).optional(),
  entryHost:z.string().max(253).regex(/^[a-z0-9.-]*$/i).optional(),
  projectId: z.string().max(80).optional(),
  visitorId: z.string().min(16).max(128),
  sessionId: z.string().min(16).max(128),
  engagementMs: z.number().int().min(0).max(30 * 60 * 1000).optional(),
  ctaId: z.string().max(80).optional(),
  targetType: z.enum(['contact','project','external','social','download','navigation','tool','demo']).optional(),
  sourceContext: z.enum(['hero','slider','project','archive','journal','contact','navigation','footer','hire','studio','service','creative_lab','tool']).optional(),
  presentationStep:z.number().int().min(1).max(8).optional(),
  projectCount:z.number().int().min(0).max(6).optional(),
  LCP:z.number().int().min(0).max(600000).optional(),INP:z.number().int().min(0).max(600000).optional(),CLS:z.number().int().min(0).max(600000).optional(),
  transferBytes:z.number().int().min(0).max(1_000_000_000).optional()
}).strict();

async function enabled() { return (process.env.ANALYTICS_SALT?.trim().length || 0) >= 16 && await featureEnabled('analytics'); }
function localHost(req: Request) { return ['localhost','127.0.0.1','::1'].includes(req.hostname.toLowerCase()); }
function normalizePath(value: string) { try { const url=new URL(value,'https://portfolio.local'); return (`/${url.pathname}`).replace(/\/{2,}/g,'/').replace(/\/$/,'') || '/'; } catch { return '/'; } }
function excludedPath(path: string) { return /^\/(creative-review|client-portal-admin|preview)([./]|$)/i.test(path) || path.startsWith('/admin') || path.startsWith('/api') || path.startsWith('/health') || path.startsWith('/share/'); }
function hash(value: string) { return createHash('sha256').update(`${process.env.ANALYTICS_SALT}:${value}`).digest('hex'); }
function device(ua: string) { return /tablet|ipad/i.test(ua) ? 'TABLET' : /mobile|android|iphone/i.test(ua) ? 'MOBILE' : 'DESKTOP'; }
function bot(ua: string) { return /bot|crawler|spider|headless|preview|lighthouse|uptime|monitor|facebookexternalhit|slurp/i.test(ua); }
function referrer(req: Request) { try { const value=req.get('referer'); return value ? new URL(value).hostname.toLowerCase().replace(/^www\./,'').slice(0,180) : null; } catch { return null; } }
import {classifySource,sessionConversions} from '../lib/session-conversions.js';

publicAnalytics.get('/config', async(req,res)=>res.json({enabled:await enabled() && (!localHost(req) || process.env.ANALYTICS_TRACK_LOCAL === 'true'),respectDnt:true}));
publicAnalytics.post('/events', async (req,res) => {
  if(!await enabled()) return res.status(202).json({ok:true,tracked:false,reason:'disabled'});
  if(localHost(req) && process.env.ANALYTICS_TRACK_LOCAL !== 'true') return res.status(202).json({ok:true,tracked:false,reason:'local'});
  if(req.get('dnt') === '1' || req.get('sec-gpc') === '1') return res.status(202).json({ok:true,tracked:false,reason:'privacy'});
  if(req.cookies?.mh_admin_session) return res.status(202).json({ok:true,tracked:false,reason:'admin'});
  const ua=(req.get('user-agent')||'').slice(0,500);
  if(bot(ua)) return res.status(202).json({ok:true,tracked:false,reason:'bot'});
  const parsed=eventSchema.safeParse(req.body);
  if(!parsed.success) return res.status(400).json({error:'Invalid analytics event'});
  const path=normalizePath(parsed.data.path);
  if(excludedPath(path)) return res.status(202).json({ok:true,tracked:false,reason:'excluded'});
  let projectId:string|undefined;
  if(parsed.data.projectId){const exists=await db.project.findUnique({where:{id:parsed.data.projectId},select:{id:true}});projectId=exists?.id;}
  const ref=(parsed.data.entryHost??referrer(req))?.toLowerCase().replace(/^www\./,'');
  const host=ref && ref!==req.hostname.toLowerCase().replace(/^www\./,'') ? ref.slice(0,180):null;
  const country=(req.get('x-vercel-ip-country')||req.get('cf-ipcountry')||'').toUpperCase();
  const metadata={...(parsed.data.eventType==='engagement'?{LCP:parsed.data.LCP,INP:parsed.data.INP,CLS:parsed.data.CLS}:{}),...(parsed.data.eventType==='engagement'&&parsed.data.transferBytes!==undefined?{transferBytes:parsed.data.transferBytes}:{}),...(parsed.data.ctaId?{ctaId:parsed.data.ctaId}:{}),...(parsed.data.targetType?{targetType:parsed.data.targetType}:{}),...(parsed.data.sourceContext?{sourceContext:parsed.data.sourceContext}:{}),...(parsed.data.presentationStep?{presentationStep:parsed.data.presentationStep}:{}),...(parsed.data.projectCount!==undefined?{projectCount:parsed.data.projectCount}:{})};
  await db.analyticsEvent.create({data:{eventType:parsed.data.eventType,path,normalizedPath:path,pageTitle:parsed.data.pageTitle||null,projectId,visitorHash:hash(parsed.data.visitorId),sessionHash:hash(parsed.data.sessionId),referrerHost:host,source:classifySource(host),deviceType:device(ua),countryCode:/^[A-Z]{2}$/.test(country)?country:null,engagementMs:parsed.data.engagementMs||0,metadata:metadata as Prisma.InputJsonValue}});
  res.status(202).json({ok:true,tracked:true});
});

const rangeSchema=z.object({from:z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),to:z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),days:z.coerce.number().int().min(1).max(366).optional()});
function range(query:unknown){const p=rangeSchema.safeParse(query);if(!p.success)throw new Error('Use valid from/to dates or days (1-366).');const now=new Date();const to=p.data.to?new Date(`${p.data.to}T23:59:59.999Z`):now;const from=p.data.from?new Date(`${p.data.from}T00:00:00.000Z`):new Date(to.getTime()-((p.data.days||30)-1)*86400000);if(from>to||to.getTime()-from.getTime()>366*86400000)throw new Error('Date range must be between 1 and 366 days.');const span=to.getTime()-from.getTime()+1;return{from,to,previousFrom:new Date(from.getTime()-span),previousTo:new Date(from.getTime()-1)}}
const pct=(current:number,previous:number)=>({current,previous,change:previous===0?(current===0?0:null):Math.round(((current-previous)/previous)*1000)/10,state:previous===0&&current>0?'new':'comparable'});
const unique=(rows:{visitorHash:string|null}[])=>new Set(rows.map(x=>x.visitorHash).filter(Boolean)).size;
const sessions=(rows:{sessionHash:string|null}[])=>new Set(rows.map(x=>x.sessionHash).filter(Boolean)).size;
const round=(n:number,d=1)=>Number(n.toFixed(d));
type EventRow=Awaited<ReturnType<typeof db.analyticsEvent.findMany>>[number];

async function report(query:unknown){
  const r=range(query);const cap=100001;
  const rows=await db.analyticsEvent.findMany({where:{occurredAt:{gte:r.previousFrom,lte:r.to}},orderBy:{occurredAt:'asc'},take:cap,include:{project:{select:{title:true,slug:true}}}});
  const partial=rows.length===cap;const current=rows.filter(x=>x.occurredAt>=r.from);const previous=rows.filter(x=>x.occurredAt<r.from);
  const [inquiries,previousInquiries,statuses]=await Promise.all([db.inquiry.count({where:{createdAt:{gte:r.from,lte:r.to}}}),db.inquiry.count({where:{createdAt:{gte:r.previousFrom,lte:r.previousTo}}}),db.inquiry.groupBy({by:['status'],where:{createdAt:{gte:r.from,lte:r.to}},_count:{_all:true}})]);
  const summarize=(list:EventRow[],iq:number)=>{const visitors=unique(list),sessionCount=sessions(list),pageViews=list.filter(x=>x.eventType==='page_view').length,projectViews=list.filter(x=>x.eventType==='project_view').length;return{visitors,sessions:sessionCount,pageViews,projectViews,avgPagesPerSession:sessionCount?round(pageViews/sessionCount,2):0,inquiries:iq,conversionRate:visitors?round(iq/visitors*100,2):0}};
  const currentSummary=summarize(current,inquiries),previousSummary=summarize(previous,previousInquiries);
  const comparisons=Object.fromEntries(Object.keys(currentSummary).map(k=>[k,pct(currentSummary[k as keyof typeof currentSummary],previousSummary[k as keyof typeof previousSummary])]));
  const dayMap=new Map<string,{date:string;visitors:Set<string>;sessions:Set<string>;pageViews:number;projectViews:number;inquiries:number}>();
  for(const row of current){const key=row.occurredAt.toISOString().slice(0,10);const item=dayMap.get(key)||{date:key,visitors:new Set(),sessions:new Set(),pageViews:0,projectViews:0,inquiries:0};if(row.visitorHash)item.visitors.add(row.visitorHash);if(row.sessionHash)item.sessions.add(row.sessionHash);if(row.eventType==='page_view')item.pageViews++;if(row.eventType==='project_view')item.projectViews++;dayMap.set(key,item)}
  const inquiryDates=await db.inquiry.findMany({where:{createdAt:{gte:r.from,lte:r.to}},select:{createdAt:true,tags:true}}),intentCounts=new Map<string,number>();for(const iq of inquiryDates){const key=iq.createdAt.toISOString().slice(0,10);const item=dayMap.get(key)||{date:key,visitors:new Set(),sessions:new Set(),pageViews:0,projectViews:0,inquiries:0};item.inquiries++;dayMap.set(key,item);const intent=iq.tags.find(tag=>tag.startsWith('intent:'))?.slice(7).toUpperCase()||'GENERAL';intentCounts.set(intent,(intentCounts.get(intent)||0)+1)}
  const timeseries=[...dayMap.values()].sort((a,b)=>a.date.localeCompare(b.date)).map(x=>({date:x.date,visitors:x.visitors.size,sessions:x.sessions.size,pageViews:x.pageViews,projectViews:x.projectViews,inquiries:x.inquiries}));
  function groups(key:(row:EventRow)=>string|null,filter?:(row:EventRow)=>boolean){const map=new Map<string,{value:string;views:number;visitors:Set<string>;engagement:number}>();for(const row of current){if(filter&&!filter(row))continue;const value=key(row);if(!value)continue;const item=map.get(value)||{value,views:0,visitors:new Set(),engagement:0};item.views++;if(row.visitorHash)item.visitors.add(row.visitorHash);item.engagement+=row.engagementMs;map.set(value,item)}return [...map.values()].sort((a,b)=>b.views-a.views).slice(0,25).map(x=>({value:x.value,views:x.views,visitors:x.visitors.size,avgEngagementMs:x.views?Math.round(x.engagement/x.views):0}))}
  const projectGroups=new Map<string,{projectId:string;title:string;slug:string;views:number;visitors:Set<string>;engagement:number;inquiryAssists:number}>();for(const row of current.filter(x=>x.projectId)){const key=row.projectId!;const item=projectGroups.get(key)||{projectId:key,title:row.project?.title||'Deleted project',slug:row.project?.slug||'',views:0,visitors:new Set(),engagement:0,inquiryAssists:0};if(row.eventType==='project_view')item.views++;if(row.visitorHash)item.visitors.add(row.visitorHash);item.engagement+=row.engagementMs;if(row.eventType==='inquiry_submit_success')item.inquiryAssists++;projectGroups.set(key,item)}
  const projects=[...projectGroups.values()].sort((a,b)=>b.views-a.views).slice(0,25).map(x=>({...x,visitors:x.visitors.size,avgEngagementMs:x.views?Math.round(x.engagement/x.views):0}));
  const statusCount=Object.fromEntries(statuses.map(x=>[x.status,x._count._all]));
  return{enabled:true,partial,conversions:sessionConversions(current),range:{from:r.from.toISOString(),to:r.to.toISOString(),timezone:'UTC'},overview:currentSummary,comparisons,timeseries,projects,pages:groups(x=>x.normalizedPath,x=>x.eventType==='page_view'),events:groups(x=>x.eventType),referrers:groups(x=>x.referrerHost),sources:groups(x=>x.source),devices:groups(x=>x.deviceType),countries:groups(x=>x.countryCode),inquiryIntents:[...intentCounts].map(([intent,count])=>({intent,count})).sort((a,b)=>b.count-a.count),funnel:{contactViews:current.filter(x=>x.eventType==='contact_view').length,formStarts:current.filter(x=>x.eventType==='form_start').length,submissions:inquiries,qualified:statusCount.QUALIFIED||0,won:statusCount.WON||0}};
}

adminAnalytics.get('/report',async(req,res)=>{if(!await enabled())return res.json({enabled:false,reason:'Enable Analytics in Control Center and configure a 16+ character ANALYTICS_SALT.'});try{res.json(await report(req.query))}catch(e){res.status(400).json({error:e instanceof Error?e.message:'Invalid analytics request'})}});
adminAnalytics.get('/monitoring',async(req,res)=>{
  if(res.locals.currentUser?.role!=='ADMIN')return res.sendStatus(403);
  res.setHeader('Cache-Control','private, no-store');
  const now=new Date(),activeFrom=new Date(now.getTime()-5*60_000),databaseStarted=performance.now();
  const serverMs=()=>Math.round(performance.now()-databaseStarted);
  const limit=25000;
  try{
    await db.$queryRaw`SELECT 1`;
    const database={online:true,responseMs:Math.max(0,Math.round((performance.now()-databaseStarted)*10)/10)};
    const active=await db.analyticsEvent.findMany({where:{occurredAt:{gte:activeFrom}},select:{visitorHash:true,sessionHash:true,normalizedPath:true,occurredAt:true},orderBy:{occurredAt:'desc'},take:5000});
    const recentPaths=[...active.reduce((map,item)=>{const path=item.normalizedPath||'/';const prior=map.get(path);map.set(path,{path,events:(prior?.events||0)+1,lastSeenAt:prior?.lastSeenAt||item.occurredAt.toISOString()});return map},new Map<string,{path:string;events:number;lastSeenAt:string}>()).values()].slice(0,10);
    const activeSummary={windowMinutes:5,visitors:distinct(active.map(item=>item.visitorHash)),sessions:distinct(active.map(item=>item.sessionHash)),recentPaths,partial:active.length===5000};
    if(req.query.live==='1')return res.json({generatedAt:now.toISOString(),active:activeSummary,database,serverMs:serverMs(),liveOnly:true});
    const currentFrom=new Date(now.getTime()-7*86400_000),previousFrom=new Date(now.getTime()-14*86400_000);
    const [events,inquiries,media,aiChecks]=await Promise.all([
      db.analyticsEvent.findMany({where:{occurredAt:{gte:previousFrom,lt:now}},orderBy:{occurredAt:'desc'},select:{visitorHash:true,sessionHash:true,eventType:true,occurredAt:true,metadata:true},take:limit}),
      db.inquiry.findMany({where:{createdAt:{gte:previousFrom,lt:now}},orderBy:{createdAt:'desc'},take:limit,select:{createdAt:true,tags:true}}),
      db.media.aggregate({where:{deletedAt:null,status:'COMPLETE'},_count:{_all:true},_sum:{size:true}}),
      db.systemCheck.findMany({where:{service:'Assistant request',checkedAt:{gte:previousFrom,lt:now}},orderBy:{checkedAt:'desc'},select:{status:true,checkedAt:true},take:limit})
    ]);
    const countWindow=(from:Date,to:Date):WindowCounts=>{
      const list=events.filter(item=>item.occurredAt>=from&&item.occurredAt<to),ai=aiChecks.filter(item=>item.checkedAt>=from&&item.checkedAt<to),iq=inquiries.filter(item=>item.createdAt>=from&&item.createdAt<to);
      const transfer=list.flatMap(item=>{if(item.eventType!=='engagement'||!item.metadata||Array.isArray(item.metadata)||typeof item.metadata!=='object')return[];const value=Number((item.metadata as Record<string,unknown>).transferBytes);return Number.isSafeInteger(value)&&value>=0?[value]:[]});
      return{visitors:distinct(list.map(item=>item.visitorHash)),sessions:distinct(list.map(item=>item.sessionHash)),pageViews:list.filter(item=>item.eventType==='page_view').length,conversions:iq.length,aiSessions:distinct(list.filter(item=>item.eventType==='ask_mh_reply').map(item=>item.sessionHash)),aiConversions:iq.filter(item=>item.tags.includes('source:/ask-mh')).length,transferBytes:transfer.reduce((sum,value)=>sum+value,0),transferSamples:transfer.length,aiAnswered:ai.filter(item=>item.status==='ANSWERED').length,aiLimited:ai.filter(item=>item.status==='LIMITED').length,aiFailed:ai.filter(item=>item.status==='FAILED').length};
    };
    const current=countWindow(currentFrom,now),previous=countWindow(previousFrom,currentFrom),storage=storageAvailability(process.env);
    const vitals=['LCP','INP','CLS'].map(name=>{
      const values=events.flatMap(row=>{
        if(row.occurredAt<currentFrom||row.eventType!=='engagement'||!row.metadata||typeof row.metadata!=='object'||Array.isArray(row.metadata))return [];
        const value=row.metadata[name];
        return typeof value==='number'?[value]:[];
      }).sort((a,b)=>a-b);
      return {name,count:values.length,p75:values.length?values[Math.ceil(values.length*.75)-1]/(name==='CLS'?1000:1):null};
    });
    res.json({vitals,generatedAt:now.toISOString(),active:activeSummary,database,serverMs:serverMs(),media:{assets:media._count._all,bytes:Number(media._sum.size||0),provider:storage.provider,externalStorageConfigured:storage.configured,bandwidth:{available:current.transferSamples>0,bytes:current.transferSamples?current.transferBytes:null,samples:current.transferSamples,scope:'browser resource transfer estimates'}},weekly:{windowDays:7,current,previous,comparison:compareWindows(current,previous),partial:events.length===limit||aiChecks.length===limit||inquiries.length===limit},limitations:['Active visitors are inferred from privacy-preserving analytics events in the last five minutes.','Transfer estimates cover browsers that supplied Resource Timing totals, not provider billing or CDN egress.','AI usage counts assistant outcomes, not provider tokens or billing.','Conversions are stored inquiries.']});
  }catch{res.status(503).json({generatedAt:now.toISOString(),error:'Monitoring data is temporarily unavailable.'})}
});
adminAnalytics.get('/export.xlsx',async(req,res)=>{if(!await enabled())return res.status(409).json({error:'Analytics is disabled'});try{const data=await report(req.query),workbook=new ExcelJS.Workbook();const add=(name:string,rows:Record<string,unknown>[])=>{const sheet=workbook.addWorksheet(name);const keys=Object.keys(rows[0]||{});sheet.columns=keys.map(key=>({header:key,key,width:Math.min(54,Math.max(14,key.length+3))}));sheet.addRows(rows);if(keys.length){sheet.views=[{state:'frozen',ySplit:1}];sheet.autoFilter={from:'A1',to:`${sheet.getColumn(sheet.columnCount).letter}1`};sheet.getRow(1).font={bold:true,color:{argb:'FF111111'}};sheet.getRow(1).fill={type:'pattern',pattern:'solid',fgColor:{argb:'FFC6FF4C'}};sheet.eachRow(row=>{row.alignment={vertical:'top',wrapText:true}})}return sheet};add('Overview',[{from:data.range.from,to:data.range.to,partial:data.partial,...data.overview}]);add('Daily traffic',data.timeseries);add('Projects',data.projects);add('Pages',data.pages);add('Event taxonomy',data.events);add('Referrers',data.referrers);add('Sources',data.sources);add('Devices',data.devices);add('Countries',data.countries);add('Inquiry intent',data.inquiryIntents);add('Funnel',[data.funnel]);const out=Buffer.from(await workbook.xlsx.writeBuffer()),stamp=new Date().toISOString().slice(0,10);res.setHeader('Content-Type','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');res.setHeader('Content-Disposition',`attachment; filename="analytics-${stamp}.xlsx"`);res.send(out)}catch(e){res.status(400).json({error:e instanceof Error?e.message:'Analytics export failed'})}});
for(const section of ['overview','timeseries','projects','pages','events','referrers','devices','countries','funnel'] as const){adminAnalytics.get(`/${section}`,async(req,res)=>{if(!await enabled())return res.json({enabled:false});try{const data=await report(req.query);res.json({enabled:true,range:data.range,partial:data.partial,[section]:data[section]})}catch(e){res.status(400).json({error:e instanceof Error?e.message:'Invalid analytics request'})}})}
adminAnalytics.post('/aggregate',async(req,res)=>{if(!await enabled())return res.status(409).json({error:'Analytics is disabled'});try{const data=await report(req.body||{});const dateRows=data.timeseries.map(x=>({date:new Date(`${x.date}T00:00:00.000Z`),dimensionType:'OVERALL',dimensionValue:'ALL',uniqueVisitors:BigInt(x.visitors),sessions:BigInt(x.sessions),pageViews:BigInt(x.pageViews),projectViews:BigInt(x.projectViews),inquiries:BigInt(x.inquiries)}));for(const row of dateRows)await db.analyticsDaily.upsert({where:{date_dimensionType_dimensionValue:{date:row.date,dimensionType:row.dimensionType,dimensionValue:row.dimensionValue}},create:row,update:row});res.json({ok:true,days:dateRows.length,partial:data.partial})}catch(e){res.status(400).json({error:e instanceof Error?e.message:'Aggregation failed'})}});
adminAnalytics.delete('/cleanup',async(req,res)=>{const confirm=z.object({confirm:z.literal('DELETE_EXPIRED_ANALYTICS')}).safeParse(req.body);if(!confirm.success)return res.status(400).json({error:'Confirmation phrase is required'});const days=Math.min(3650,Math.max(1,Number(process.env.ANALYTICS_RETENTION_DAYS||365)));const cutoff=new Date(Date.now()-days*86400000);const [events,daily]=await db.$transaction([db.analyticsEvent.deleteMany({where:{occurredAt:{lt:cutoff}}}),db.analyticsDaily.deleteMany({where:{date:{lt:cutoff}}})]);await db.activityLog.create({data:{action:'ANALYTICS_CLEANUP',entity:'ANALYTICS',label:`Deleted ${events.count} events and ${daily.count} aggregates older than ${days} days`}});res.json({ok:true,cutoff,deletedEvents:events.count,deletedDaily:daily.count})});

export { publicAnalytics, adminAnalytics };
