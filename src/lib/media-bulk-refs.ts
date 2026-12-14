import { normalizeMediaUrl } from './media-list.js';
import type { Prisma } from '@prisma/client';

export type MediaReferenceCatalog = {
  projects: Array<{title:string;coverImage?:string|null;homepageImage?:string|null;sliderImage?:string|null;sliderMobileImage?:string|null;ogImage?:string|null;gallery?:unknown;projectBlocks?:unknown}>;
  content: Array<{title:string;coverImage?:string|null;gallery?:unknown;body?:string|null}>;
  brands: Array<{name:string;logoAsset?:string|null;logoDark?:string|null}>;
  testimonials: Array<{client:string;photo?:string|null}>;
  settings: Record<string,unknown>|null;
};

export type MediaReferenceClient=Pick<Prisma.TransactionClient,'project'|'content'|'brand'|'testimonial'|'siteSettings'>;

export async function loadMediaReferenceCatalog(client:MediaReferenceClient):Promise<MediaReferenceCatalog>{
  const [projects,content,brands,testimonials,settings]=await Promise.all([
    client.project.findMany({select:{title:true,coverImage:true,homepageImage:true,sliderImage:true,sliderMobileImage:true,ogImage:true,gallery:true,projectBlocks:true}}),
    client.content.findMany({select:{title:true,coverImage:true,gallery:true,body:true}}),
    client.brand.findMany({select:{name:true,logoAsset:true,logoDark:true}}),
    client.testimonial.findMany({select:{client:true,photo:true}}),
    client.siteSettings.findFirst()
  ]);
  return {projects,content,brands,testimonials,settings:settings as unknown as Record<string,unknown>|null};
}



function serializedIncludes(value:unknown,url:string){
  return String(JSON.stringify(value)||'').includes(url);
}

export function findMediaReferences(catalog:MediaReferenceCatalog,url:string){
  const references:string[]=[];
  const normalized=normalizeMediaUrl(url);
  const has=(value:unknown)=>typeof value==='string'&&normalizeMediaUrl(value)===normalized;
  for(const project of catalog.projects){
    if([project.coverImage,project.homepageImage,project.sliderImage,project.sliderMobileImage,project.ogImage].some(has)||serializedIncludes(project.gallery,url)||serializedIncludes(project.projectBlocks,url))references.push(`Project: ${project.title}`);
  }
  for(const item of catalog.content){
    if(has(item.coverImage)||serializedIncludes(item.gallery,url)||String(item.body||'').includes(url))references.push(`Content: ${item.title}`);
  }
  for(const brand of catalog.brands)if(has(brand.logoAsset)||has(brand.logoDark))references.push(`Brand: ${brand.name}`);
  for(const testimonial of catalog.testimonials)if(has(testimonial.photo))references.push(`Testimonial: ${testimonial.client}`);
  if(catalog.settings&&(has(catalog.settings.heroImage)||has(catalog.settings.ogImage)||serializedIncludes(catalog.settings,url)))references.push('Site settings');
  return references;
}
