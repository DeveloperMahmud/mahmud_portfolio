import {test,expect} from '@playwright/test';
test('homepage public requests and lab performance',async({page,baseURL},info)=>{
 const requests={};
 await page.route('**/*',route=>{
  const url=new URL(route.request().url());
  if(url.origin!==baseURL)return route.abort();
  if(url.pathname.startsWith('/api/')){
    requests[url.pathname]=(requests[url.pathname]||0)+1;
    return route.fulfill({json:{projects:[],content:[],testimonials:[],brands:[],settings:{siteName:'Portfolio',heroConfig:{supportingCopy:'Sample design work'}}}});
  }
  return route.continue();
 });
 await page.addInitScript(()=>{
   window.lab={lcp:0,cls:0,interaction:0};
   for(const [type,key] of [['largest-contentful-paint','lcp'],['layout-shift','cls'],['event','interaction']]){
     if(!PerformanceObserver.supportedEntryTypes.includes(type))continue;
     new PerformanceObserver(list=>{for(const e of list.getEntries()){
       if(key==='lcp')window.lab.lcp=e.startTime;
       if(key==='cls'&&!e.hadRecentInput)window.lab.cls+=e.value;
       if(key==='interaction'&&e.interactionId)window.lab.interaction=Math.max(window.lab.interaction,e.duration);
     }}).observe({type,buffered:true,durationThreshold:16});
   }
 });
 await page.goto('/');
 await expect(page.locator('html')).toHaveAttribute('data-home-base-ready','true');
 await page.locator('.hero-visual img').evaluate(img=>img.decode());
 await page.getByRole('button',{name:'A project',exact:true}).click();
 await page.getByRole('button',{name:'Hiring',exact:true}).click();
 await expect(page.locator('.inquiry-purpose [aria-pressed=true]')).toHaveText('Hiring');
 const lab=await page.evaluate(()=>window.lab);
 console.log(info.project.name,JSON.stringify({lab,requests}));
 for(const name of ['settings','projects','testimonials'])expect(requests['/api/public/'+name],name).toBe(1);
});

test('failed optimized hero retries the original and accepts a Studio replacement',async({page,baseURL})=>{
  const fallback='/assets/hero-portrait.webp';
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.origin!==baseURL)return route.abort();
    if(url.pathname==='/perf-fixture')return route.fulfill({contentType:'text/html',body:
      '<script src="/public-media.js" defer></script><div class="hero-visual"><img src="'+fallback+'" srcset="/unavailable.webp 640w" sizes="100vw"></div>'});
    return route.continue();
  });
  await page.goto('/perf-fixture');
  const img=page.locator('.hero-visual img');
  await expect.poll(()=>img.evaluate(el=>el.naturalWidth)).toBeGreaterThan(0);
  expect(await img.evaluate(el=>el.currentSrc)).toBe(baseURL+fallback);
  await img.evaluate(el=>window.setHeroSource(el,'/assets/portfolio-share.jpg'));
  await img.evaluate(el=>el.decode());
  expect(await img.evaluate(el=>el.currentSrc)).toBe(baseURL+'/assets/portfolio-share.jpg');
});

test('hero remeasures after resizing without observer loops',async({page,baseURL})=>{
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.origin!==baseURL)return route.abort();
    if(url.pathname.startsWith('/api/'))return route.fulfill({json:{projects:[],content:[],brands:[],testimonials:[],settings:{}}});
    return route.continue();
  });
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-home-base-ready','true');
  const intro=page.locator('[data-typewriter]').first();
  for(const width of [1440,390,820,320,1280]){
    await page.setViewportSize({width,height:800});
    await intro.evaluate(async el=>{
      await document.fonts.ready;
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    });
    expect(await intro.evaluate(el=>parseFloat(el.style.getPropertyValue('--phrase-height')))).toBeGreaterThan(0);
  }
  expect(errors).toEqual([]);
});

import {heroUpdate,leadText,phrases,supportingCopy} from '../scripts/publish-home-copy.mjs';

test('product story intro and service links',async({page,baseURL},info)=>{
 const previous=['BRANDS THAT SELL','E-COMMERCE CREATIVES','VISUALS THAT CONVERT','CREATIVE THAT CONNECTS'];
 const typewriterConfig={phrases:previous,loop:true,preset:'EDITORIAL'};
 const row={heroLeadText:'I DESIGN',heroTypewriterPhrases:previous,typewriterConfig,heroConfig:{enabled:true,theme:'CINEMATIC',leadText:'I DESIGN',phrases:previous,typewriterConfig,supportingCopy:'Creative design focused on Amazon, e-commerce and visual communication.'}};
 const settings=heroUpdate(row);
 settings.serviceLinks=[{slug:'amazon-premium-a-plus',title:'Amazon Premium A+ Content'}];
 expect(heroUpdate(settings)).toBeNull();
 expect(heroUpdate({...row,heroLeadText:'My headline'})).toBeNull();
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',route=>{
   const url=new URL(route.request().url());
   if(url.origin!==baseURL)return route.abort();
   if(url.pathname.startsWith('/api/'))return route.fulfill({json:{projects:[],content:[],testimonials:[],brands:[],settings}});
   return route.continue();
 });
 await page.goto('/');
 await page.evaluate(()=>document.fonts.ready);
 await expect(page.locator('.hero-title>span').first()).toHaveText(leadText);
 await expect(page.locator('.typewriter-output').first()).toHaveText(phrases[0]);
 await expect(page.locator('.hero-bottom p')).toHaveText(supportingCopy);
 await page.waitForTimeout(750);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
 await page.screenshot({path:info.outputPath('intro.png')});
 const link=page.locator('.home-specialties a').first();
 await expect(link).toHaveAttribute('href','/services/amazon-premium-a-plus');
 await link.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
 await page.waitForTimeout(700);
 await page.screenshot({path:info.outputPath('services.png')});
 expect(errors).toEqual([]);
});

import {behanceCaseStudies} from '../scripts/behance-case-studies.mjs';
test('homepage journey with public project artwork and no invented testimonial',async({page,baseURL},info)=>{
 const projects=[1,3].map(i=>({...behanceCaseStudies[i].project,id:String(i)}));
 const errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 await page.route('**/*',route=>{
   const url=new URL(route.request().url());
   if(url.origin!==baseURL)return route.abort();
   if(url.pathname.startsWith('/api/'))return route.fulfill({json:{projects,content:[],testimonials:[],brands:[{name:'Preview',logoAsset:projects[0].coverImage}],settings:{footerConfig:{whatsapp:{enabled:true,phoneNumber:'12025550123'}}}}});
   return route.continue();
 });
 await page.goto('/');
 const list=await page.evaluate(()=>window.HomeStructure.defaults().filter(x=>x.enabled).map(x=>x.key));
 expect(list).toEqual(['hero','selected_work','brands','capabilities','featured_case','trust','before_after','process','clients','about','skills','tools','creative_lab','journal','faq','contact']);
 for(const id of ['featured-case','before-after']){
   const section=page.locator('#'+id);
   await expect(section).toBeVisible();
   await section.locator('img').first().evaluate(img=>{img.scrollIntoView({block:'center',behavior:'instant'});return img.decode()});
   await section.screenshot({path:info.outputPath(id+'.png')});
 }
 await expect(page.locator('#before-after .tint-detail img')).toHaveCount(2);
 const order=await page.evaluate(()=>[...document.querySelectorAll('main > section')].filter(node=>node.offsetHeight).map(node=>node.id||'hero'));
 expect(order.filter(id=>['hero','work','brandSamples','services','featured-case','trust','before-after','about','skills','tools','faq','contact'].includes(id))).toEqual(['hero','work','brandSamples','services','featured-case','trust','before-after','about','skills','tools','faq','contact']);
 if(info.project.name!=='1440'){
   const ai=page.locator('.ai-assistant-launcher'),wa=page.locator('.whatsapp-widget');
   await expect(wa).toBeVisible();
   await expect(ai).toBeVisible();
   for(const width of [320,390,430,768,820]){
     await page.setViewportSize({width,height:700});
     await page.waitForTimeout(260);
     const [brand,a,w,menu]=await Promise.all(['header .brand','.ai-assistant-launcher','.whatsapp-widget','header .menu-toggle'].map(sel=>page.locator(sel).first().boundingBox()));
     expect(a.x,JSON.stringify({width,brand,a,w,menu})).toBeGreaterThanOrEqual(brand.x+brand.width);
     expect(a.x+a.width).toBeLessThanOrEqual(w.x);
     expect(w.x+w.width).toBeLessThanOrEqual(menu.x);
     expect(w.y+w.height).toBeLessThan(94);
     if(width===390)await page.screenshot({path:info.outputPath('dock.png')});
   }
   await ai.click({timeout:3000});
   await expect(page.locator('#aiAssistantPanel')).toBeVisible();
 }
 await expect(page.locator('#testimonials')).toBeHidden();
 await expect(page.locator('#special')).toBeHidden();
 await expect(page.locator('#stackedSliderModules')).toBeHidden();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
 expect(errors).toEqual([]);
});

test('public proof excludes demo marks and respects publication data',async({page,baseURL})=>{
 let published=false;
 await page.route('**/*',route=>{
   const url=new URL(route.request().url());
   if(url.origin!==baseURL)return route.abort();
   if(!url.pathname.startsWith('/api/'))return route.continue();
   const brands=[{name:'Legacy',logoAsset:'/uploads/portfolio/1790966134276-drop.png'},{name:'Test',logoAsset:'/assets/demo-motion.svg'}];
   if(published)brands.push({name:'Fixture',logoAsset:'/assets/hero-portrait.webp'});
   return route.fulfill({json:{projects:[],content:[],testimonials:published?[{client:'Test fixture',quote:'Fixture review for layout testing only.'}]:[],brands,settings:{}}});
 });
 await page.goto('/');
 await expect(page.locator('#brandSamples')).toBeHidden();
 await expect(page.locator('#testimonials')).toBeHidden();
 published=true;
 await page.reload();
 await expect(page.locator('#brandSamples')).toBeVisible();
 await expect(page.locator('#brandTrack img[alt=Fixture]')).toHaveCount(2);
 await expect(page.locator('#brandTrack .sample-brand-mark')).toHaveCount(0);
 await expect(page.locator('#testimonialPublic')).toContainText('Fixture review');
 await expect(page.locator('#testimonials')).toBeVisible();
 await page.goto('/?brandPreview=1');
 await expect(page.locator('#brandSamples .brand-logo img').first()).toBeVisible();
 await expect(page.locator('#brandSamples')).toContainText('NOT CLIENTS');
});
