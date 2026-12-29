import {summarizeAi} from './ai-usage.js';
import {db} from './db.js';
import {assistantKeys} from './assistant-keys.js';
import {z} from 'zod';

export const assistantLimits={
  dailyLimit:z.number().int().min(1).max(10000).default(100),
  library:z.array(z.object({title:z.string().trim().min(1).max(120),body:z.string().trim().min(1).max(3000),enabled:z.boolean()}).strict()).max(20).default([])
};
export const dayKey=(now=new Date())=>now.toISOString().slice(0,10);
export const historyCutoff=()=>new Date(Date.now()-30*86400000);

export async function reserveQuestion(limit:number){
  const day=dayKey();
  // One atomic admission per visitor request, even across serverless instances.
  const result=await db.$executeRaw`INSERT INTO "AssistantDay" ("day","requests") VALUES (${day},1)
    ON CONFLICT ("day") DO UPDATE SET "requests"="AssistantDay"."requests"+1
    WHERE "AssistantDay"."requests"<${limit}`;
  return result===1;
}

export function relevantFacts(library:z.infer<typeof assistantLimits.library>,query:string){
  const words=[...new Set(query.toLowerCase().match(/[\p{L}\p{M}\d]+/gu)||[])].filter(word=>word.length>1);
  return library.filter(item=>item.enabled).map(({title,body})=>{
    const text=(title+' '+body).toLowerCase();
    return {title,body,score:words.filter(word=>text.includes(word)).length};
  }).sort((a,b)=>b.score-a.score).slice(0,4).map(({title,body})=>({title,body}));
}
export function safeExcerpt(value:string){
  return value.replace(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi,'[email]').replace(/(?:\+?\d[\s().-]*){8,}/g,'[number]').replace(/\b[\w-]{32,}\b/g,'[redacted]').slice(0,2400);
}
export async function insights(){
  const {primary,secondary}=assistantKeys();
  const day=dayKey(),since=new Date(day+'T00:00:00Z');
  const [meter,usage,turns,results,leads,unresolved,checks]=await Promise.all([
    db.systemCheck.findMany({where:{checkedAt:{gte:since},service:{in:['CMS AI assistance','Assistant request']}},orderBy:{checkedAt:'desc'},take:5000,select:{service:true,metadata:true}}),
    db.assistantDay.findUnique({where:{day}}),
    db.assistantTurn.findMany({where:{createdAt:{gte:historyCutoff()}},orderBy:{createdAt:'desc'},take:100}),
    db.systemCheck.groupBy({by:['status'],where:{service:'Assistant request',checkedAt:{gte:since}},_count:true}),
    db.inquiry.count({where:{tags:{has:'source:/ask-mh'},createdAt:{gte:since}}}),
    db.assistantTurn.count({where:{createdAt:{gte:historyCutoff()},unresolved:true}}),
    Promise.all(['primary','secondary'].map(key=>db.systemCheck.findFirst({where:{service:'Assistant key '+key},orderBy:{checkedAt:'desc'},select:{status:true,checkedAt:true}})))
  ]);
  return {meter:summarizeAi(meter),day,used:usage?.requests||0,turns,leads,unresolved,results:Object.fromEntries(results.map(r=>[r.status,r._count])),
    keys:[Boolean(primary),Boolean(secondary&&secondary!==primary)].map((configured,i)=>({configured,last:configured?checks[i]:null}))};
}
