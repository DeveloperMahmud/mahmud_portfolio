export type MediaUsage = {kind:string;label:string};

type GalleryItem = {url?:unknown};
type ProjectSource = {
  title:string;coverImage?:string|null;homepageImage?:string|null;sliderImage?:string|null;
  sliderMobileImage?:string|null;ogImage?:string|null;gallery?:unknown;
};
type ContentSource = {title:string;coverImage?:string|null;gallery?:unknown;body?:string|null};
type BrandSource = {name:string;logoAsset?:string|null;logoDark?:string|null};
type TestimonialSource = {client:string;photo?:string|null};
type SettingsSource = {heroImage?:string|null;ogImage?:string|null}|null;

export type MediaUsageSources = {
  projects:ProjectSource[];
  content:ContentSource[];
  brands:BrandSource[];
  testimonials:TestimonialSource[];
  settings:SettingsSource;
};

export function normalizeMediaUrl(value:unknown){
  return String(value||'').split('?')[0].replace(/\\/g,'/');
}

export function createMediaUsageResolver(sources:MediaUsageSources){
  const exact=new Map<string,MediaUsage[]>();
  const add=(value:unknown,kind:string,label:string)=>{
    const url=normalizeMediaUrl(value);
    if(!url)return;
    const list=exact.get(url)||[];
    list.push({kind,label});
    exact.set(url,list);
  };
  const gallery=(value:unknown,kind:string,label:string)=>{
    if(!Array.isArray(value))return;
    for(const item of value as GalleryItem[])add(item?.url,kind,label);
  };

  for(const item of sources.projects){
    add(item.coverImage,'PROJECT COVER',item.title);
    add(item.homepageImage,'PROJECT HOMEPAGE',item.title);
    add(item.sliderImage,'PROJECT SLIDER',item.title);
    add(item.sliderMobileImage,'PROJECT SLIDER MOBILE',item.title);
    add(item.ogImage,'PROJECT OG',item.title);
    gallery(item.gallery,'PROJECT GALLERY',item.title);
  }
  for(const item of sources.content){
    add(item.coverImage,'JOURNAL COVER',item.title);
    gallery(item.gallery,'JOURNAL GALLERY',item.title);
  }
  for(const item of sources.brands){
    add(item.logoAsset,'BRAND LOGO',item.name);
    add(item.logoDark,'BRAND DARK LOGO',item.name);
  }
  for(const item of sources.testimonials)add(item.photo,'TESTIMONIAL PHOTO',item.client);
  add(sources.settings?.heroImage,'HERO IMAGE','Homepage Hero');
  add(sources.settings?.ogImage,'OG IMAGE','Site SEO');

  return (url:string)=>{
    const usage=[...(exact.get(normalizeMediaUrl(url))||[])];
    for(const item of sources.content){
      if(url&&item.body?.includes(url))usage.push({kind:'JOURNAL BODY',label:item.title});
    }
    return usage;
  };
}

export function mediaMatchesSearch(media:{originalName?:unknown;filename?:unknown;alt?:unknown;title?:unknown;description?:unknown;tags?:unknown;folder?:unknown},query:string){
  const tags=Array.isArray(media.tags)?media.tags:[];
  return [media.originalName,media.filename,media.alt,media.title,media.description,media.folder,...tags]
    .filter(Boolean).join(' ').toLowerCase().includes(query.trim().toLowerCase());
}

export function paginateMedia<T>(rows:T[],requestedPage:number,pageSize:number){
  const total=rows.length,pages=Math.max(1,Math.ceil(total/pageSize)),page=Math.min(Math.max(1,requestedPage),pages);
  const start=(page-1)*pageSize;
  return {media:rows.slice(start,start+pageSize),total,page,pageSize,pages};
}
