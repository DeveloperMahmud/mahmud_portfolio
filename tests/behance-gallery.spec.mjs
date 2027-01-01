import {guides} from '../scripts/studio-guides.mjs';
import {test,expect} from '@playwright/test';
import {behanceCaseStudies} from '../scripts/behance-case-studies.mjs';

for (const {project,source} of behanceCaseStudies.slice(14)) {
  test('curated gallery '+project.slug, async({page,baseURL},info)=>{
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',route=>{
      const url=new URL(route.request().url());
      if(url.origin!==baseURL)return route.abort();
      if(url.pathname==='/work/'+project.slug)return route.fulfill({path:'portfolio/project.html'});
      if(url.pathname.startsWith('/api/'))return route.fulfill({json:{project,settings:{},relatedProjects:[]}});
      return route.continue();
    });
    await page.goto('/work/'+project.slug);
    await expect(page.locator('h1')).toHaveText(project.title);
    const link=page.locator('.case-blocks a[href*="behance.net/gallery/"]');
    await expect(link).toHaveAttribute('href',source.projectUrl);
    await expect(link).toBeVisible();
    const images=page.locator('.project-detail-hero-frame img,.case-gallery img');
    await expect(images).toHaveCount(project.gallery.length+1);
    await images.evaluateAll(nodes=>Promise.all(nodes.map(node=>{node.loading='eager';return node.decode()})));
    await page.evaluate(()=>document.fonts.ready);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
    expect(errors).toEqual([]);
    await page.screenshot({path:info.outputPath('hero.png')});
  });
}

import {stories} from '../scripts/studio-journal.mjs';
import {articleData} from '../scripts/studio-collection.mjs';

test('studio journal renders all collection articles with artwork and working project links',async({page,baseURL},info)=>{
  test.setTimeout(150000);
  const articles=[...guides,...stories];
  const content=articles.map((s,i)=>articleData(s,behanceCaseStudies.find(e=>e.project.slug===s.projectSlug).project,i,new Date(),baseURL));
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',route=>{
    const u=new URL(route.request().url());
    if(u.origin!==baseURL)return route.abort();
    if(u.pathname.startsWith('/journal/'))return route.fulfill({path:'portfolio/blog.html'});
    if(u.pathname.startsWith('/api/'))return route.fulfill({json:{content,settings:{}}});
    return route.continue();
  });
  for(const [i,s] of articles.entries()){
    await page.goto('/journal/'+s.slug);
    await expect(page.locator('h1:visible')).toHaveText(s.title);
    await expect(page.locator('.article-body a').last()).toHaveAttribute('href',baseURL+'/work/'+s.projectSlug);
    await page.locator('.article-cover').evaluate(img=>img.decode());
    await page.evaluate(()=>document.fonts.ready);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),s.slug).toBeLessThanOrEqual(1);
    if(i===0)await page.screenshot({path:info.outputPath('journal.png')});
  }
  expect(errors).toEqual([]);
});

import fs from 'node:fs';
const specialties=JSON.parse(fs.readFileSync('src/lib/service-specialties.ts','utf8').split('export const specialties = ')[1].trim().slice(0,-1));

test('specialty pages, directory and quotation paths',async({page,baseURL},info)=>{
  test.setTimeout(180000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',route=>{
    const u=new URL(route.request().url());
    if(u.origin!==baseURL)return route.abort();
    if(u.pathname.startsWith('/services/'))return route.fulfill({path:'portfolio/service.html'});
    if(u.pathname.startsWith('/api/public/services/')){
      const s=specialties.find(item=>u.pathname.endsWith('/'+item.slug));
      const guide=guides.find(g=>g.slug===s.guide);
      return route.fulfill({json:{service:s,requirements:s.requirements,context:s.context,guide,
        projects:s.projectSlugs.map(slug=>behanceCaseStudies.find(e=>e.project.slug===slug).project),
        processSteps:s.steps.map((summary,i)=>({title:['Brief','Design','Handoff'][i],summary})),faqs:s.faqs,
        actions:{primary:{label:'Request a quote ↗',url:'/?quote=1&service='+s.slug+'#contact'},secondary:{label:'All services',url:'/services'}}}});
    }
    if(u.pathname.startsWith('/api/'))return route.fulfill({json:{specialties:specialties.map(s=>({...s,detail:s.deliverables[0]})),services:[],settings:{}}});
    return route.continue();
  });
  await page.goto('/services.html');
  await expect(page.locator('#specialtyDirectory a')).toHaveCount(10);
  await page.locator('#specialtyDirectory').screenshot({path:info.outputPath('directory.png')});
  for(const s of specialties){
    await page.goto('/services/'+s.slug);
    await expect(page.locator('#serviceHeading')).toHaveText(s.title);
    await expect(page.locator('#serviceProjects article')).toHaveCount(s.projectSlugs.length);
    await expect(page.locator('.service-packages-section li')).toHaveCount(s.requirements.length);
    await expect(page.locator('#serviceActions a').first()).toHaveAttribute('href',new RegExp(s.slug+'#contact'));
    await expect(page.locator('.service-packages-section a')).toHaveAttribute('href','/journal/'+s.guide);
    await page.evaluate(()=>document.fonts.ready);
    if(s===specialties[0])await page.screenshot({path:info.outputPath('hero.png')});
    await page.locator('#serviceQuestions summary').first().click();
    await expect(page.locator('#serviceQuestions p').first()).toBeVisible();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),s.slug).toBeLessThanOrEqual(1);
  }
  expect(errors).toEqual([]);
});

test('specialty pages edit and retain saved CMS overrides',async({page,baseURL},info)=>{
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  let saved;
  await page.route('**/*',route=>{
    const u=new URL(route.request().url());
    if(u.origin!==baseURL)return route.abort();
    if(u.pathname==='/admin.html')return route.fulfill({contentType:'text/html',body:'<link rel="stylesheet" href="/admin-studio-mode.css"><form id="siteConfigForm"><textarea id="aboutConfig"></textarea></form><script src="/admin-studio-mode.js"></script>'});
    if(u.pathname.endsWith('/specialties'))return route.fulfill({json:{pages:specialties}});
    if(u.pathname.endsWith('/studio-profile')){
      saved=route.request().postDataJSON();
      return route.fulfill({json:{settings:{aboutConfig:saved}}});
    }
    return route.continue();
  });
  await page.goto('/admin.html');
  const editor=page.locator('#specialtyPagesEditor');
  await editor.locator(':scope > summary').click();
  await expect(editor.locator('[data-specialty]')).toHaveCount(10);
  const row=editor.locator('[data-specialty]').first();
  await row.locator('summary').click();
  await row.locator('[name=title]').fill('New title');
  await row.locator('[name=published]').uncheck();
  await page.locator('#saveStudioProfile').click();
  await expect.poll(()=>saved?.studioConfig.specialtyPages[0].title).toBe('New title');
  expect(saved.studioConfig.specialtyPages[0].isPublished).toBe(false);
  await expect(page.locator('#studioProfileMsg')).toContainText('saved');
  await editor.locator(':scope > summary').click();
  await expect(row.locator('summary')).toHaveText('New title');
  expect(errors).toEqual([]);
});

import {planEditorial} from '../scripts/publish-project-editorial.mjs';

test('phase four portfolio stories',async({page,baseURL},info)=>{
  test.setTimeout(240000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const projects=planEditorial(behanceCaseStudies.map(({project})=>({...project,id:project.slug})))
    .map(({row,data})=>({...row,...data}));
  let project;
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.origin!==baseURL)return route.abort();
    if(url.pathname.startsWith('/work/'))return route.fulfill({path:'portfolio/project.html'});
    if(url.pathname.startsWith('/api/'))return route.fulfill({json:{project,settings:{},
      relatedProjects:project.relatedProjectIds.map(id=>projects.find(p=>p.id===id))}});
    return route.continue();
  });
  for(const item of projects){
    project=item;
    await page.goto('/work/'+item.slug);
    await expect(page.locator('h1')).toHaveText(item.title);
    const blocks=page.locator('.case-blocks');
    for(const text of [item.challenge,item.approach,item.results,...item.deliverables])await expect(blocks).toContainText(text);
    await expect(page.locator('.related-work a')).toHaveCount(3);
    const quote=new URL(await page.locator('.case-inquiry a').getAttribute('href'),baseURL);
    expect(quote.searchParams.get('projectTitle')).toBe(item.title);
    await expect(page.locator('.project-detail-hero-frame img')).toHaveAttribute('alt',item.sliderImageAlt);
    await page.locator('.project-detail img').evaluateAll(nodes=>Promise.all(nodes.map(node=>{node.loading='eager';return node.decode()})));
    await page.evaluate(()=>document.fonts.ready);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),item.slug).toBeLessThanOrEqual(1);
    if(item===projects[0])await page.screenshot({path:info.outputPath('hero.png')});
    expect(errors).toEqual([]);
  }
});
