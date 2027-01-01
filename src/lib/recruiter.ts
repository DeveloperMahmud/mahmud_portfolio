import { z } from 'zod';

const internalOrHttps=z.string().max(1000).refine(value=>{
  if(/^\/(?!\/)[^\s]*$/.test(value))return true;
  try{return new URL(value).protocol==='https:'}catch{return false}
},'Use a site-relative path or HTTPS URL.');

const action=z.object({label:z.string().trim().min(1).max(80),url:internalOrHttps}).strict();
const experience=z.object({kind:z.enum(['WORK','EDUCATION','CERTIFICATION']).optional(),role:z.string().trim().min(1).max(160),company:z.string().trim().min(1).max(160),start:z.string().trim().max(60),end:z.string().trim().max(60),summary:z.string().trim().max(700),verified:z.boolean()}).strict();
const pillar=z.object({pillarId:z.string().trim().regex(/^[a-z0-9-]{1,60}$/),title:z.string().trim().min(1).max(160),summary:z.string().trim().max(700),evidenceProjectSlugs:z.array(z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)).max(8),toolIds:z.array(z.string().regex(/^[FM]0[1-6]$/)).max(8),sortOrder:z.number().int().min(0).max(1000),isPublished:z.boolean()}).strict();

export const recruiterConfigSchema=z.object({
  roleTitle:z.string().trim().min(1).max(160).default('Amazon & E-commerce Creative Designer'),
  headline:z.string().trim().min(1).max(240).default('Product stories. Built for Amazon.'),
  introduction:z.string().trim().min(1).max(900).default('I’m Mahmudul Hassan, a designer based in Bangladesh. I turn product photos, specifications and brand guidelines into Amazon listing images and Premium A+ Content. My engineering background helps me spot the detail a shopper needs to make a choice.'),
  workPreferences:z.string().trim().max(360).default(''),
  availabilityStatement:z.string().trim().max(500).default(''),
  featuredProjectSlugs:z.array(z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)).max(6).default([]),
  skills:z.array(z.string().trim().min(1).max(100)).max(24).default([]),
  experience:z.array(experience).max(12).default([]),
  evidencePillars:z.array(pillar).max(8).default([]),
  primaryAction:action.default({label:'EXPLORE SELECTED WORK',url:'/work.html'}),
  contactAction:action.default({label:'RECRUITER INQUIRY',url:'/#contact'})
}).strict();

export type RecruiterConfig=z.infer<typeof recruiterConfigSchema>;

export function parseRecruiterConfig(value:unknown):RecruiterConfig{
  const source=value&&typeof value==='object'&&!Array.isArray(value)?value as Record<string,unknown>:{};
  const parsed=recruiterConfigSchema.safeParse(source.recruiterConfig);
  if(source.recruiterConfig==null)return recruiterConfigSchema.parse({
    "workPreferences": "Based in Bangladesh. I’m interested in on-site design roles abroad, especially with teams working on e-commerce and consumer brands.",
  "featuredProjectSlugs": [
      "round-powder-brush-amazon-premium-a-plus",
      "xle-4040-water-filtration-amazon",
      "shopisbd-wordpress-woocommerce-website",
      "web-services-lottie-animation"
    ],
    "skills": [
      "Amazon listing images",
      "Premium A+ Content",
      "Product retouching",
      "Brand identity",
      "WordPress & WooCommerce",
      "Lottie animation",
      "Adobe Photoshop",
      "Adobe Illustrator"
    ],
    "evidencePillars": [
      {
        "pillarId": "product-detail",
        "title": "Beauty and product imagery",
        "summary": "A close crop shows the shape of the brush head. A second view shows how it sits against the face.",
        "evidenceProjectSlugs": [
          "round-powder-brush-amazon-premium-a-plus"
        ],
        "toolIds": [],
        "sortOrder": 0,
        "isPublished": true
      },
      {
        "pillarId": "technical",
        "title": "Technical communication",
        "summary": "For a water filter, I put the model number and dimensions where buyers can check compatibility.",
        "evidenceProjectSlugs": [
          "xle-4040-water-filtration-amazon"
        ],
        "toolIds": [],
        "sortOrder": 1,
        "isPublished": true
      },
      {
        "pillarId": "web-motion",
        "title": "Web and motion",
        "summary": "I use category tiles to help shoppers navigate a store and short animations to explain a web service.",
        "evidenceProjectSlugs": [
          "shopisbd-wordpress-woocommerce-website",
          "web-services-lottie-animation"
        ],
        "toolIds": [],
        "sortOrder": 2,
        "isPublished": true
      }
    ]
  });
  return parsed.success?parsed.data:recruiterConfigSchema.parse({});
}

// Only the reviewed, blank upload gets a portfolio profile in its place.
// A replacement CV (even another test.pdf) or a removed CV remains under CMS control.
export function publicProfileDocument(about:Record<string,unknown>):Record<string,unknown>{
  if(about.cvUrl!=='https://mlu9eh7wzxfdj4wf.public.blob.vercel-storage.com/portfolio/documents/1791809719746-test.pdf')return about;
  return {...about,cvUrl:'/Mahmudul-Hassan-Profile.pdf',cvFilename:'Mahmudul-Hassan-Profile.pdf',cvLabel:'DOWNLOAD PROFILE'};
}
