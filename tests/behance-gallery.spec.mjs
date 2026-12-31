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

test('studio journal renders all ten articles with artwork and working project links',async({page,baseURL},info)=>{
  test.setTimeout(150000);
  const content=stories.map((s,i)=>articleData(s,behanceCaseStudies.find(e=>e.project.slug===s.projectSlug).project,i,new Date(),baseURL));
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',route=>{
    const u=new URL(route.request().url());
    if(u.origin!==baseURL)return route.abort();
    if(u.pathname.startsWith('/journal/'))return route.fulfill({path:'portfolio/blog.html'});
    if(u.pathname.startsWith('/api/'))return route.fulfill({json:{content,settings:{}}});
    return route.continue();
  });
  for(const [i,s] of stories.entries()){
    await page.goto('/journal/'+s.slug);
    await expect(page.locator('h1:visible')).toHaveText(s.title);
    await expect(page.locator('.article-body a')).toHaveAttribute('href',baseURL+'/work/'+s.projectSlug);
    await page.locator('.article-cover').evaluate(img=>img.decode());
    await page.evaluate(()=>document.fonts.ready);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),s.slug).toBeLessThanOrEqual(1);
    if(i===0)await page.screenshot({path:info.outputPath('journal.png')});
  }
  expect(errors).toEqual([]);
});
