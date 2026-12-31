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
