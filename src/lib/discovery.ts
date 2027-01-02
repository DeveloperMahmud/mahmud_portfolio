import {z} from 'zod';
import {db} from './db.js';
import {parseRecruiterConfig} from './recruiter.js';
import {parseStudioConfig,studioServiceRoutes,resolveService} from './studio.js';
import {seoContext,robotsText} from './seo.js';

const paths=z.array(z.string().startsWith('/').max(350)).max(3000).default([]);
export const discoverySchema=z.object({
  introduction:z.string().trim().max(1200).default(''),
  goals:z.string().trim().max(600).default(''),
  includeProfile:z.boolean().default(false),
  excluded:paths,featured:paths
}).strict();
export type Discovery=z.infer<typeof discoverySchema>;
export type Entry={group:string;title:string;path:string;summary:string};
const line=(v:string)=>v.replace(/\s+/g,' ').trim();
export function formatIndex(name:string,origin:string,entries:Entry[],config:Discovery,profile:string[]){
  const excluded=new Set(config.excluded),featured=new Set(config.featured);
  const rows=entries.filter(e=>!excluded.has(e.path));
  const text=['# '+line(name),'',line(config.introduction)];
  if(config.includeProfile&&!excluded.has('/hire'))text.push(...profile.filter(Boolean).map(line));
  if(config.goals)text.push('Career objectives: '+line(config.goals));
  const sections=new Map<string,string[]>();
  for(const e of rows){
    const title=featured.has(e.path)&&e.group==='Projects'?'Selected projects':e.group;
    if(!sections.has(title))sections.set(title,[]);
    sections.get(title)!.push('- ['+line(e.title).replace(/[\[\]]/g,'')+']('+origin+e.path+')'+(e.summary?': '+line(e.summary):''));
  }
  for(const [key,items] of [...sections].sort(([a],[b])=>Number(b==='Selected projects')-Number(a==='Selected projects')))
    text.push('','## '+key,...items);
  return text.join('\n')+'\n';
}

export async function discoveryInfo(ctx:Awaited<ReturnType<typeof seoContext>>,entries:Entry[],draft?:Discovery){
  const [row,site]=await Promise.all([
    db.systemCheck.findUnique({where:{id:'discovery-settings'}}),
    db.siteSettings.findFirst({select:{aboutConfig:true}})
  ]);
  const config=draft??discoverySchema.parse(row?.metadata??{});
  const person=ctx.entity, recruiter=parseRecruiterConfig(site?.aboutConfig);
  const studio=parseStudioConfig(site?.aboutConfig);
  for(const route of studioServiceRoutes){
    const s=resolveService(studio,route);
    if(s?.isPublished)entries.push({group:'Services',title:s.title,path:'/services/'+route.slug,summary:s.summary});
  }
  const profile=[person?.professionalTitle,person?.shortBio||person?.longBio,person?.expertise?.join(', '),recruiter.workPreferences].filter((s):s is string=>!!s);
  const issues=entries.filter(e=>e.group!=='Resources'&&line(e.summary).length<45).map(e=>'Add a more descriptive summary for '+e.title+' ('+e.path+')');
  if(!person?.shortBio)issues.unshift('Add a short biography in Entity.');
  if(!person?.expertise.length)issues.unshift('List your specialities in Entity.');
  const robots=robotsText(ctx.origin,(ctx.settings?.crawlerConfig??{}) as Record<string,unknown>);
  const text=formatIndex(person?.publicName||ctx.settings?.siteName||'Mahmudul Hassan',ctx.origin,entries,config,profile);
  return {config,entries,text,issues,robots,profile,origin:ctx.origin,updated:row?.checkedAt};
}
