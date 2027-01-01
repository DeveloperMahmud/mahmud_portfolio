import {isDeepStrictEqual} from 'node:util';
import {editorial} from './project-editorial.mjs';
import {behanceCaseStudies} from './behance-case-studies.mjs';

const reviewed = new Map(behanceCaseStudies.map(({project})=>[project.slug,project]));
const protectedFields = ['title','coverImage','sliderImage','sliderImageAlt','homepageImage','description','projectSubtitle',
  'challenge','approach','results','deliverables','projectBlocks','seoTitle','seoDescription','ogTitle','ogDescription'];

export function planEditorial(rows){
  const bySlug=new Map(rows.map(row=>[row.slug,row]));
  return editorial.map(entry=>{
    const {slug,question,challenge,approach,results,deliverables,alt,seoTitle,seoDescription,focus,related}=entry;
    const row=bySlug.get(slug), original=reviewed.get(slug);
    if(!row || !original)throw Error('Missing published project: '+slug);
    const changed=protectedFields.find(key=>!isDeepStrictEqual(row[key]??null,original[key]??null));
    if(changed || row.relatedProjectIds?.length || !isDeepStrictEqual(row.gallery.map(i=>[i.url,i.alt]),original.gallery.map(i=>[i.url,i.alt])))
      throw Error('Review CMS changes first: '+slug+' '+(changed||'gallery/relations'));

    const describe=item=>item.url===row.coverImage ? {...item,alt} : item;
    const gallery=row.gallery.map(describe);
    const projectBlocks=structuredClone(row.projectBlocks);
    const [intro,outcome]=projectBlocks.filter(b=>b.type==='TEXT');
    intro.data={eyebrow:'Challenge',heading:question,body:challenge};
    outcome.data={eyebrow:'Solution',heading:'The final design',body:results};
    projectBlocks.splice(1,0,{id:'case-approach',enabled:true,type:'TEXT',data:{heading:'My approach',body:approach}});
    projectBlocks.forEach((block,index)=>{
      block.sortOrder=index;
      if(block.type==='DELIVERABLES')block.data.items=deliverables;
      if(block.type==='GALLERY')block.data.items=block.data.items.map(describe);
      if(block.type==='FULL_BLEED_IMAGE')block.data.caption=block.data.alt;
    });
    const data={challenge,approach,results,deliverables,projectBlocks,gallery,sliderImageAlt:alt,
      description:seoDescription,projectSubtitle:seoDescription,seoTitle,seoDescription,ogTitle:seoTitle,ogDescription:seoDescription,
      relatedProjectIds:related.map(key=>bySlug.get(key).id)};
    if(!row.caseStudyStyle?.heroFocalPoint || row.caseStudyStyle.heroFocalPoint==='AUTO')
      data.caseStudyStyle={...row.caseStudyStyle,heroFocalPoint:'50% '+focus+'%'};
    return {row,data};
  });
}

export async function publishEditorial(tx,revision){
  const id='project-editorial-28-v1';
  if(await tx.activityLog.findUnique({where:{id}}))return;
  const now=new Date();
  const rows=await tx.project.findMany({where:{slug:{in:editorial.map(item=>item.slug)},deletedAt:null,
    visibility:'PUBLIC',status:'PUBLISHED',clientOnly:false,OR:[{scheduledAt:null},{scheduledAt:{lte:now}}]}});
  for(const {row,data} of planEditorial(rows)){
    await revision(tx,'PROJECT',row.id,row,{summary:'Before case study editorial review',sourceAction:'SAVE'});
    await tx.project.update({where:{id:row.id,updatedAt:row.updatedAt},data:{...data,publicModifiedAt:now}});
  }
  await tx.activityLog.create({data:{id,action:'PROJECT_EDITORIAL_UPDATE',entity:'PROJECT',entityId:id,label:'Reviewed 28 portfolio case studies'}});
}

if(process.env.VERCEL_ENV==='production' && process.argv[1]?.endsWith('publish-project-editorial.mjs')){
  const {db}=await import('../dist/src/lib/db.js');
  const {createRevisionInTransaction}=await import('../dist/src/lib/revisions.js');
  try{
    await db.$transaction(tx=>publishEditorial(tx,createRevisionInTransaction),{timeout:100000});
  }finally{await db.$disconnect()}
}
