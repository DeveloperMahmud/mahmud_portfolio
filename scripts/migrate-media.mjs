// Local rehearsal only. Use a restored copy, never the source database.
import {pathToFileURL} from 'node:url';
import {PrismaClient,Prisma} from '@prisma/client';
import {assertLoopbackDatabase} from './offsite-backup-lib.mjs';

export function mediaMapper(from,to){
  for(const value of [from,to]){
    const u=new URL(value);
    if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash||!value.endsWith('/')||u.href!==value)
      throw Error('Use canonical HTTPS media prefixes with trailing slashes.');
  }
  if(from.startsWith(to)||to.startsWith(from))throw Error('Prefixes must be independent.');
  const map=value=>{
    if(typeof value==='string')return value.replace(/https:\/\/[^\s"'<>()[\]]+/g,url=>url.startsWith(from)?to+url.slice(from.length):url);
    if(Array.isArray(value))return value.map(map);
    if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([key,v])=>[key,map(v)]));
    return value;
  };
  return map;
}

async function main(){
  const url=assertLoopbackDatabase(process.env.OFFSITE_REHEARSAL_DATABASE_URL||'',process.env.DATABASE_URL||'');
  const u=new URL(url);
  if(!/^\/(rehearsal|portfolio_staging)$/.test(u.pathname)||u.search||u.hash||process.env.VERCEL)
    throw Error('Expected a local rehearsal or portfolio_staging database without query parameters.');
  const apply=process.argv.includes('--apply');
  const map=mediaMapper(process.env.MEDIA_FROM,process.env.MEDIA_TO);
  const db=new PrismaClient({datasourceUrl:url});
  const counts={};
  try{
    await db.$transaction(async tx=>{
      for(const model of Prisma.dmmf.datamodel.models){
        if(!['Media','Brand','Project','HomepageSection','Content','CreativeTool','SiteSettings','CustomPage','PageTemplate','ReusableBlock','Testimonial','EntityProfile','SeoSettings','NavigationPreset'].includes(model.name))continue;
        const table=tx[model.name[0].toLowerCase()+model.name.slice(1)];
        const fields=model.fields.filter(f=>['String','Json'].includes(f.type)&&!f.isId&&!/^(slug|key|checksum|id|provider)$/i.test(f.name)).map(f=>f.name);
        const select=Object.fromEntries(['id',...fields].map(k=>[k,true]));
        let cursor;
        do{
          const rows=await table.findMany({select,orderBy:{id:'asc'},take:50,...(cursor?{cursor:{id:cursor},skip:1}:{})});
          for(const row of rows){
            const data={};
            for(const key of fields){
              const next=map(row[key]);
              if(JSON.stringify(next)!==JSON.stringify(row[key]))data[key]=next;
            }
            if(!Object.keys(data).length)continue;
            counts[model.name]=(counts[model.name]||0)+1;
            if(apply)await table.update({where:{id:row.id},data});
          }
          cursor=rows.length===50?rows.at(-1).id:null;
        }while(cursor);
      }
    },{timeout:120000});
    console.log({mode:apply?'applied to local copy':'preview only',changedRecords:counts});
  }finally{await db.$disconnect()}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)
  main().catch(()=>{console.error('Migration stopped. Check local target, URL prefixes and database constraints.');process.exitCode=1});
