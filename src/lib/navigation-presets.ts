import { z } from 'zod';

export const navigationBlockData=z.object({
  menuSetId:z.string().trim().max(191),
  source:z.enum(['GLOBAL','NAMED']),
  appearance:z.enum(['GLASS_CAPSULE','MINIMAL','SOLID','FLOATING','CENTERED','SIDEBAR','OVERLAY']),
  alignment:z.enum(['LEFT','CENTER','RIGHT']),
  showLogo:z.boolean(),
  showCta:z.boolean(),
  sticky:z.boolean(),
  dropdownHover:z.boolean()
}).strip().superRefine((data,ctx)=>{
  if(data.source==='NAMED'&&!data.menuSetId)ctx.addIssue({code:'custom',path:['menuSetId'],message:'Choose a named menu set.'});
  if(data.source==='GLOBAL'&&data.menuSetId)ctx.addIssue({code:'custom',path:['menuSetId'],message:'Global menu widgets cannot pin a named menu set.'});
});

export const menuLocations=['DEFAULT','HOME','WORK','SERVICES','HIRE','STUDIO','JOURNAL','CREATIVE_LAB','FOOTER'] as const;
const safeNavigationUrl=(value:string)=>{
  if(/[\\\s\u0000-\u001f]/.test(value))return false;
  if(value.startsWith('#'))return /^#[a-zA-Z][\w:.-]*$/.test(value);
  if(value.startsWith('/'))return !value.startsWith('//')&&!value.includes('\\');
  try{const url=new URL(value);return ['https:','mailto:','tel:'].includes(url.protocol)&&!url.username&&!url.password}catch{return false}
};
const safeIcon=(value:string)=>!value||/^[\p{L}\p{N}\s✦↗→←↓↑★●◆◇◈▦]{1,32}$/u.test(value)||safeNavigationUrl(value);

export const navigationItemSchema:z.ZodType<any>=z.lazy(()=>z.object({
  id:z.string().trim().min(1).max(90),label:z.string().trim().min(1).max(80),
  url:z.string().trim().min(1).max(500).refine(safeNavigationUrl,'Use a same-site path, section anchor, HTTPS URL, email or phone link.'),
  enabled:z.boolean().default(true),newTab:z.boolean().default(false),desktop:z.boolean().default(true),tablet:z.boolean().default(true),mobile:z.boolean().default(true),
  style:z.enum(['LINK','CTA']).default('LINK'),icon:z.string().trim().max(500).nullable().optional().refine(value=>value==null||safeIcon(value),'Use a small symbol, same-site path or HTTPS icon URL.'),
  badge:z.string().trim().max(32).nullable().optional(),children:z.array(navigationItemSchema).max(12).default([])
}).strict());

export const navigationStylesSchema=z.object({
  appearance:z.enum(['GLASS_CAPSULE','MINIMAL','SOLID','FLOATING','CENTERED','SIDEBAR','OVERLAY']).default('GLASS_CAPSULE'),
  alignment:z.enum(['LEFT','CENTER','RIGHT']).default('RIGHT'),sticky:z.boolean().default(true),showLogo:z.boolean().default(true),showCta:z.boolean().default(true),dropdownHover:z.boolean().default(true),
  locations:z.array(z.enum(menuLocations)).max(menuLocations.length).default([])
}).strict();

function countItems(items:z.infer<typeof navigationItemSchema>[]):number{return items.reduce((total,item)=>total+1+countItems(item.children||[]),0)}
export const navigationPresetSchema=z.object({
  name:z.string().trim().min(1).max(120),slug:z.string().trim().optional(),description:z.string().trim().max(500).nullable().optional(),isGlobal:z.boolean().default(false),enabled:z.boolean().default(true),
  items:z.array(navigationItemSchema).max(30).default([]),styles:navigationStylesSchema.default(()=>navigationStylesSchema.parse({}))
}).strict().superRefine((value,ctx)=>{
  if(countItems(value.items)>60)ctx.addIssue({code:'custom',path:['items'],message:'A menu set can contain at most 60 links including dropdown links.'});
  const ids=new Set<string>();
  const visit=(items:z.infer<typeof navigationItemSchema>[],depth:number)=>items.forEach((item,index)=>{if(depth>2)ctx.addIssue({code:'custom',path:['items',index,'children'],message:'Menu dropdowns support two nested levels.'});if(ids.has(item.id))ctx.addIssue({code:'custom',path:['items',index,'id'],message:'Every menu item needs a unique ID.'});ids.add(item.id);visit(item.children||[],depth+1)});
  visit(value.items,0);
});

export type NavigationPresetInput=z.infer<typeof navigationPresetSchema>;
export type PublishedMenuSet=NavigationPresetInput&{id:string;slug:string;publishedAt?:string|null;publicModifiedAt?:string|null};

export function publicMenuSet(snapshot:unknown):PublishedMenuSet|null{
  if(!snapshot||typeof snapshot!=='object'||Array.isArray(snapshot))return null;
  const raw=snapshot as Record<string,unknown>,parsed=navigationPresetSchema.safeParse({name:raw.name,slug:raw.slug,enabled:raw.enabled,items:raw.items,isGlobal:raw.isGlobal,styles:navigationStylesSchema.catch(navigationStylesSchema.parse({})).parse(raw.styles||{})});
  if(!parsed.success||raw.enabled===false)return null;
  const keep=(items:NavigationPresetInput['items']):NavigationPresetInput['items']=>items.filter(item=>item.enabled).map(item=>({...item,children:keep(item.children||[])}));
  return {...parsed.data,id:String(raw.id||''),slug:String(raw.slug||''),items:keep(parsed.data.items),publishedAt:typeof raw.publishedAt==='string'?raw.publishedAt:null,publicModifiedAt:typeof raw.publicModifiedAt==='string'?raw.publicModifiedAt:null};
}
