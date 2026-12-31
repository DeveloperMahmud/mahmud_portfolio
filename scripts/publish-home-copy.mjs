export const leadText='I turn products into';
export const phrases=['visual stories that sell.'];
export const supportingCopy='I’m Mahmudul Hassan, a creative designer specializing in Amazon A+ Content, product listing images, brand visuals and digital experiences.';

const previous=['BRANDS THAT SELL','E-COMMERCE CREATIVES','VISUALS THAT CONVERT','CREATIVE THAT CONNECTS'];
export function heroUpdate(row){
  const hero=row?.heroConfig;
  if(!hero || hero.leadText!=='I DESIGN' || row.heroLeadText!=='I DESIGN' ||
    hero.supportingCopy!=='Creative design focused on Amazon, e-commerce and visual communication.' ||
    ![hero.phrases,hero.typewriterConfig?.phrases,row.typewriterConfig?.phrases,row.heroTypewriterPhrases]
      .every(list=>JSON.stringify(list)===JSON.stringify(previous)))return null;
  const intro=config=>({...config,phrases,loop:false});
  return {heroLeadText:leadText,heroTypewriterPhrases:phrases,typewriterConfig:intro(row.typewriterConfig),
    heroConfig:{...hero,leadText,phrases,supportingCopy,typewriterConfig:intro(hero.typewriterConfig)}};
}

if(process.env.VERCEL_ENV==='production' && process.argv[1]?.endsWith('publish-home-copy.mjs')){
  const {db}=await import('../dist/src/lib/db.js');
  const {createRevisionInTransaction}=await import('../dist/src/lib/revisions.js');
  const id='home-product-story-copy-v1';
  try{
    await db.$transaction(async tx=>{
      if(await tx.activityLog.findUnique({where:{id}}))return;
      const row=await tx.siteSettings.findFirst();
      const data=heroUpdate(row);
      if(!data)return;
      await createRevisionInTransaction(tx,'SITE_SETTINGS',row.id,row,{summary:'Before homepage introduction update',sourceAction:'SAVE'});
      await tx.siteSettings.update({where:{id:row.id,updatedAt:row.updatedAt},data});
      await tx.activityLog.create({data:{id,action:'HOMEPAGE_INTRO_UPDATE',entity:'SITE_SETTINGS',entityId:row.id,label:'Updated homepage headline and introduction'}});
    },{timeout:30000});
  }finally{await db.$disconnect()}
}
