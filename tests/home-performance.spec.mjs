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
