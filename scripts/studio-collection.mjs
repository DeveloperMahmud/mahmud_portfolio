import { stories } from "./studio-journal.mjs";

export const demoProjects = [
  {"title":"Premium A+ — Outdoor Hydration","slug":"premium-a-plus-outdoor-hydration","coverImage":"assets/demo-a-plus.svg"},
  {"title":"Amazon Listing — Smart Kitchen Tool","slug":"amazon-listing-smart-kitchen-tool","coverImage":"assets/demo-listing.svg"},
  {"title":"Brand Identity — Northline","slug":"brand-identity-northline","coverImage":"assets/demo-brand.svg"},
  {"title":"Amazon Storefront — Home & Living","slug":"amazon-storefront-home-living","coverImage":"assets/demo-store.svg"},
  {"title":"Product Motion — Launch Film","slug":"product-motion-launch-film","coverImage":"assets/demo-motion.svg"},
  {"title":"Landing Page — Product Launch","slug":"landing-page-product-launch","coverImage":"assets/demo-web.svg"},
  {"title":"Electrical SLD — Commercial Building","slug":"electrical-sld-commercial-building","coverImage":"assets/demo-sld.svg"},
  {"title":"Packaging System — Everyday Goods","slug":"packaging-system-everyday-goods","coverImage":"assets/demo-pack.svg"},
];

const release = 'portfolio-behance-journal-10-v1';
const oldCovers = [
  ['how-i-approach-amazon-a-plus-content','a-plus','holiday-goodnight-set'],
  ['designing-listing-images-that-communicate-fast','listing','tmnt-face-body-glitter-jelly-amazon-listing'],
  ['creative-thinking-technical-precision','sld','xle-4040-water-filtration-amazon'],
  ['from-product-information-to-visual-story','brand','hedwig-pouch-and-balm'],
];

export function articleData(story, project, index, now, origin) {
  const {projectSlug, ...fields} = story;
  const url = new URL('/work/' + projectSlug, origin).href;
  return {
    ...fields, type:'BLOG', author:'Mahmudul Hassan', status:'PUBLISHED',
    body: fields.body + '\n\n[View the project · ' + project.title + '](' + url + ')',
    coverImage: project.coverImage, tags:[fields.category, project.service].filter(Boolean),
    seoTitle: fields.title, seoDescription: fields.excerpt, focusTopic:fields.title,
    ogTitle:fields.title, ogDescription:fields.excerpt, ogImage:project.coverImage,
    relatedProjectIds:[project.id], references:[{label:project.title,url}],
    publicModifiedAt:now, publishedAt:now, sortOrder:index,
  };
}

// One owner-approved production batch. A later CMS restore must survive redeployment.
export async function publishCollection(db, entries, origin) {
  return db.$transaction(async tx=>{
    if (await tx.activityLog.findUnique({where:{id:release}})) return;
    const now = new Date();
    for (const [i,story] of stories.entries()) {
      const entry = entries.find(e=>e.project.slug===story.projectSlug);
      if (!entry) throw new Error('Missing project for '+story.slug);
      const {resultMetrics, ...project} = entry.project;
      const existing = await tx.project.findUnique({where:{slug:project.slug}});
      if (existing && (existing.liveUrl!==entry.source.projectUrl || existing.deletedAt ||
          existing.status!=='PUBLISHED' || existing.clientOnly || existing.visibility!=='PUBLIC')) {
        throw new Error('Review project conflict: '+project.slug);
      }
      const saved = existing || await tx.project.create({data:{...project,status:'PUBLISHED',publicModifiedAt:now}});
      const prior = await tx.content.findUnique({where:{slug:story.slug}});
      if (!prior) await tx.content.create({data:articleData(story,saved,i,now,origin)});
      else if (!prior.relatedProjectIds.includes(saved.id)) throw new Error('Review journal conflict: '+story.slug);
    }
    for(const [slug, image, projectSlug] of oldCovers){
      const source = entries.find(e=>e.project.slug===projectSlug);
      if (source) await tx.content.updateMany({
        where:{slug,deletedAt:null,coverImage:'assets/demo-'+image+'.svg'},
        data:{coverImage:source.project.coverImage,publicModifiedAt:now},
      });
    }
    const trashed = await tx.project.updateMany({
      where:{deletedAt:null,OR:demoProjects},
      data:{deletedAt:now,deletedBy:'studio-collection'},
    });
    await tx.activityLog.create({data:{id:release,action:'STUDIO_COLLECTION_PUBLISHED',entity:'Project',
      label:'Published portfolio collection and journal. Demo projects moved to Trash: '+trashed.count}});
  },{timeout:60000});
}
