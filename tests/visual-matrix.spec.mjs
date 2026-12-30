import {expect,test} from '@playwright/test';

const projects=['eyeshadow-pink','premium-a-plus','eyelash','makeup-brushes'].map((slug,i)=>({
  id:i+1,slug,title:['Colour in motion','A+ editorial','Eyelash collection','Makeup brushes'][i],
  featured:true,client:'Fixture',type:'Design',year:2025-i,category:i?'Amazon':'Identity',
  coverImage:'/assets/case-studies/behance/'+slug+'/cover.webp',
  excerpt:'Finding the right balance between product, colour and type.',
  body:'## Designing for clarity\n\nA clear hierarchy guides the eye.\n\n'.repeat(5)
}));
const tool={canonicalId:'F01',kind:'FLAGSHIP',productStatus:'PREVIEW',publishedSlug:'thumbnail',
  title:'Thumbnail preview',demoMode:'CONCEPT_DEMO',category:'Design',
  shortDescription:'Sample creative tool',featureBullets:[],steps:[]};
const fixture={
  projects,project:projects[0],nextProject:projects[1],content:projects,brands:[],testimonials:[],
  service:{title:'Amazon Listing Images',summary:projects[0].excerpt,deliverables:['Listing images']},
  settings:{themeConfig:{motionScale:0}},tool,tools:[tool],counts:{total:1,flagship:1}
};
const routes=[
  ['home','/','index','.hero-prints a'],
  ['work','/work.html','work','.archive-card'],
  ['project','/work/eyeshadow-pink','project','.project-detail-hero'],
  ['services','/services','services','#servicesActions a'],
  ['service','/services/amazon-listing-images','service','#serviceProjects a'],
  ['journal','/blog.html','blog','.blog-card'],
  ['article','/journal/eyeshadow-pink','blog','.article-cover'],
  ['hire','/hire','hire'],['studio','/studio','studio'],
  ['lab','/creative-lab','creative-lab','[data-tool-card]'],
  ['tool','/creative-lab/thumbnail','creative-tool'],
  ['missing','/404.html','404']
];

// Measure the rendered content, including controls below the fold. Exclude
// deliberate text truncation and horizontally scrollable strips.
function layoutIssues(){
  const issues=[];
  if(document.documentElement.scrollWidth>innerWidth+1)issues.push('Document wider than viewport');
  const mark=document.querySelector('.header .brand-mark:not(.has-brand-logo)');
  if(mark?.offsetWidth && mark.textContent.trim()){
    const range=document.createRange();
    range.selectNodeContents(mark);
    const text=range.getBoundingClientRect(),box=mark.getBoundingClientRect();
    const offset=(text.top+text.bottom-box.top-box.bottom)/2;
    if(Math.abs(offset)>3)issues.push(['Brand initials off center',offset]);
  }
  for(const node of document.querySelectorAll('main :is(h1,h2,h3,button,.button,label),.header :is(button,a)')){
    const box=node.getBoundingClientRect(),style=getComputedStyle(node);
    if(!box.width||!box.height||style.visibility==='hidden')continue;
    const label=node.innerText.trim().slice(0,55)||node.getAttribute('aria-label')||node.className;
    if(style.textOverflow!=='ellipsis' && node.clientWidth && node.scrollWidth>node.clientWidth+2 &&
       ['hidden','clip'].includes(style.overflowX))issues.push([label,'clipped horizontally',node.scrollWidth,node.clientWidth]);
    if(node.matches('button,.button') && node.clientHeight && node.scrollHeight>node.clientHeight+2 &&
       ['hidden','clip'].includes(style.overflowY))issues.push([label,'clipped vertically',node.scrollHeight,node.clientHeight]);
    if(node.matches('h1,.header button') && (box.x < -1||box.right>innerWidth+1))issues.push([label,'outside viewport']);
  }
  return issues;
}

for(const [name,path,template,ready] of routes)test(name+' '+path,async({page,baseURL},info)=>{
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('response',response=>{
    if(response.status()>=400 && response.url().startsWith(baseURL+'/'))errors.push(response.status()+' '+response.url());
  });
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.origin!==baseURL)return route.abort();
    if(url.pathname.startsWith('/api/'))return route.fulfill({json:fixture});
    if(url.pathname===path)return route.fulfill({path:'portfolio/'+template+'.html'});
    return route.continue();
  });
  await page.goto(path);
  await expect(page.locator(ready||'h1').first()).toBeAttached();
  await page.evaluate(async()=>{
    await document.fonts.ready;
    const images=[...document.images].filter(img=>{
      const box=img.getBoundingClientRect();
      return img.src && box.width && box.height && box.top<innerHeight && box.left<innerWidth && box.right>0;
    });
    await Promise.all(images.map(img=>{
      img.loading='eager';
      return img.decode().catch(()=>{if(!img.naturalWidth)throw new Error('Failed to decode '+img.src);});
    }));
  });
  const output=info.outputPath(name+'.png');
  const screenshot=await page.screenshot({path:output,animations:'disabled'});
  await info.attach(name,{path:output,contentType:'image/png'});
  if(process.env.VISUAL_COMPARE==='1')expect.soft(screenshot).toMatchSnapshot(name+'.png',{maxDiffPixelRatio:0.002});
  expect.soft(await page.evaluate(layoutIssues)).toEqual([]);
  await expect.soft(page.locator('h1:visible').first()).toHaveText(/\S/);
  if(name==='tool')await expect(page.locator('h1').first()).toContainText(tool.title);
  if(name==='work'){
    const link=page.locator('a.archive-card').first();
    await expect(link).toHaveAttribute('href','/work/eyeshadow-pink');
    await page.selectOption('#archiveSort','oldest');
    await expect(page.locator('.archive-card h2').first()).toHaveText(projects.at(-1).title);
  }
  if(name==='home'){
    const toggle=page.locator('.menu-toggle').first();
    if(await toggle.isVisible()){
      await expect(toggle).toHaveAccessibleName(/menu/i);
      await toggle.focus();
      await page.keyboard.press('Enter');
      await expect(toggle).toHaveAttribute('aria-expanded','true');
      const links=page.locator('.mobile-menu nav a:visible');
      await links.first().click({trial:true});
      await links.last().click({trial:true});
      await toggle.click();
    }else{
      await page.locator('.services-group a').first().hover();
      const link=page.locator('#serviceShortcuts a').last();
      await expect(link).toBeInViewport({ratio:0.98});
      await link.hover();
      await page.mouse.move(0,350);
    }
    const actions=page.locator('.work-view-actions');
    const button=actions.locator('button');
    await expect(button).toHaveAccessibleName(/\S/);
    await button.hover();
    const a=await actions.locator('a').boundingBox(),b=await button.boundingBox();
    expect.soft(Math.abs(a.height-b.height),'action heights').toBeLessThanOrEqual(2);
    if(Math.abs(a.y-b.y)<a.height){
      expect.soft(Math.abs(a.y-b.y),'action alignment').toBeLessThanOrEqual(2);
      expect.soft(b.x-a.x-a.width,'action gap').toBeGreaterThanOrEqual(12);
    }
    await button.click();
    await expect(page.locator('#grid')).toHaveClass(/folio-list/);
    await page.locator('#inquiryForm textarea').fill('Preview');
    await expect(page.locator('#messageCount')).toHaveText('7 / 5,000');
  }
  expect(errors).toEqual([]);
});
