import type {Prisma} from '@prisma/client';
import {createHash} from 'node:crypto';

// Read and update the same explicit fields. Exclude secrets, revisions and backups.
const specs={
  project:['Project','title','coverImage homepageImage sliderImage sliderMobileImage sliderThumbnail ogImage gallery projectBlocks caseStudyStyle credits'],
  content:['Content','title','coverImage gallery body ogImage references'],
  brand:['Brand','name','logoAsset logoDark'],testimonial:['Testimonial','client','photo'],
  siteSettings:['Site settings','','heroImage ogImage typewriterConfig sliderConfig skillsConfig heroConfig capabilitiesConfig amazonConfig statementConfig aboutConfig socialLinks navigationConfig footerConfig seoConfig pageStudioConfig themeConfig'],
  homepageSection:['Homepage Studio','key','config'],customPage:['Page Studio','title','blocks ogImage publishedSnapshot'],
  pageTemplate:['Template','name','blocks thumbnail'],reusableBlock:['Reusable block','name','block'],
  navigationPreset:['Menu','name','items styles publishedSnapshot'],
  creativeTool:['Creative Lab','title','coverImage galleryImages pageBlocks ogImage publishedSnapshot'],
  entityProfile:['Profile','','portrait'],seoSettings:['SEO','','defaultOgImage'],
  reviewVersion:['Client review','','publicUrl'],reviewWorkspace:['Client portal','','portalConfig']
} as const;
type Model=keyof typeof specs;
type Entry={model:Model;id:string;label:string;values:Record<string,unknown>;text:string};
type Client=Pick<Prisma.TransactionClient,Model>;
export const mediaModels=Object.keys(specs) as Model[];
export async function loadMediaReferenceCatalog(client:Client):Promise<Entry[]>{
  const groups=await Promise.all(mediaModels.map(async model=>{
    const [,key,list]=specs[model],fields=list.split(' ');
    const select=Object.fromEntries(['id',...fields,...(key?[key]:[])].map(k=>[k,true]));
    const delegate=client[model] as unknown as {findMany(args:{select:Record<string,boolean>}):Promise<Record<string,unknown>[]>};
    const rows=await delegate.findMany({select});
    return rows.map(row=>{
      const values=Object.fromEntries(fields.map(k=>[k,row[k]]));
      return {model,id:String(row.id),label:key?String(row[key]||''):'',values,text:JSON.stringify(values)};
    });
  }));
  return groups.flat();
}

// Match URL boundaries in structured values, HTML, Markdown and CSS.
function matcher(url:string){
  const escaped=url.replace(/[.*+?^$(){}|[\]\\]/g,'\\$&');
  return new RegExp("(^|[\\s\"'(<>,\\x60])"+escaped+"(?=$|[\\s\"')<>#,?\\x60])",'g');
}
function visit(value:unknown,re:RegExp,to:string):unknown{
  if(typeof value==='string')return value.replace(re,(_,prefix)=>prefix+to);
  if(Array.isArray(value))return value.map(item=>visit(item,re,to));
  if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,visit(v,re,to)]));
  return value;
}
export function mediaPlan(catalog:Entry[],url:string,to=''){
  if(!url)return [];
  const re=matcher(url);
  return catalog.filter(row=>row.text.includes(url)).flatMap(row=>{
    const changes:Record<string,unknown>={};
    for(const [key,value] of Object.entries(row.values)){
      const changed=visit(value,re,to);
      if(JSON.stringify(changed)!==JSON.stringify(value))changes[key]=changed;
    }
    const keys=Object.keys(changes);
    if(!keys.length)return [];
    const locked=row.model==='reviewVersion'||row.model==='reviewWorkspace';
    const usage={type:specs[row.model][0],id:row.id,label:row.label,fields:keys,locked};
    return [{model:row.model,usage,changes}];
  });
}
export function findMediaReferences(catalog:Entry[],url:string){
  return mediaPlan(catalog,url).map(({usage})=>[usage.type,usage.label].filter(Boolean).join(': '));
}
export function mediaImpact(plan:ReturnType<typeof mediaPlan>,id:string,url:string){
  const usages=plan.map(p=>p.usage).sort((a,b)=>a.type.localeCompare(b.type)||a.id.localeCompare(b.id));
  const impactToken=createHash('sha256').update(JSON.stringify([id,url,usages])).digest('hex');
  return {impactToken,usages,usageCount:usages.length,replaceAllowed:usages.some(u=>!u.locked)};
}
export async function applyMediaPlan(tx:Client,plan:ReturnType<typeof mediaPlan>){
  for(const {model,usage,changes} of plan){
    if(usage.locked)continue;
    const delegate=tx[model] as unknown as {update(args:{where:{id:string};data:Record<string,unknown>}):Promise<unknown>};
    await delegate.update({where:{id:usage.id},data:changes});
  }
}
