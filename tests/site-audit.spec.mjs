import {test,expect} from '@playwright/test';
test('missing covers and deleted images keep their slots',async({page,baseURL},info)=>{
  const fallback='/assets/media-placeholder.svg';
  const projects=rows.map((item,index)=>({...item,featured:true,coverImage:index===0?null:index===1?'/deleted-test-file.jpg':item.coverImage}));
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.origin!==baseURL)return route.abort();
    if(url.pathname==='/deleted-test-file.jpg')return route.fulfill({status:404,body:''});
    if(url.pathname.startsWith('/api/'))return route.fulfill({json:{
      settings:{},projects,project:projects[0],content:projects,brands:[],testimonials:[]
    }});
    if(routes[url.pathname])return route.fulfill({path:'portfolio/'+routes[url.pathname]+'.html'});
    return route.continue();
  });
  await page.goto('/work/eyeshadow-pink');
  const cover=page.locator('.project-detail-hero');
  await expect(cover).toHaveAttribute('src',fallback);
  await cover.evaluate(img=>img.decode());
  await expect(cover).toBeVisible();
  await cover.screenshot({path:info.outputPath('empty-hero.png')});
  await page.goto('/work.html');
  const cards=page.locator('#archiveResults img');
  await expect(cards.first()).toBeAttached();
  await cards.evaluateAll(imgs=>imgs.forEach(img=>img.loading='eager'));
  const broken=page.locator('#archiveResults img[data-public-fallback-applied]').first();
  await expect(broken).toHaveAttribute('src',fallback);
  await broken.evaluate(img=>img.decode());
  await expect(page.locator('#archiveResults img[src="/assets/media-placeholder.svg"]')).toHaveCount(2);
  await broken.evaluate((img,src)=>{img.src=src},rows[2].coverImage);
  await broken.waitFor({state:'detached'});
  await page.goto('/blog.html');
  await expect(page.locator('.blog-media img').first()).toHaveAttribute('src',fallback);
  expect(errors).toEqual([]);
});
test('responsive work actions, WhatsApp, playback and inquiry',async({page,baseURL})=>{
  const settings={footerConfig:{whatsapp:{enabled:true,phoneNumber:'12025550123'}},
    sliderConfig:{enabled:true,mode:'AUTO',mobileAuto:true}};
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.origin!==baseURL)return route.abort();
    if(url.pathname==='/api/public/homepage')return route.fulfill({json:{sections:['hero','featured_slider','selected_work','contact'].map(key=>({key,enabled:true}))}});
    if(url.pathname.startsWith('/api/'))return route.fulfill({json:{settings,
      projects:rows.map(row=>({...row,featured:true})),content:[],brands:[],testimonials:[]}});
    return route.continue();
  });
  await page.goto('/');
  const widget=page.locator('[data-whatsapp-widget]');
  await expect(widget).toBeInViewport();
  await expect(widget).toHaveAttribute('href','https://wa.me/12025550123');
  const actions=page.locator('.work-view-actions');
  await expect(actions.locator('button')).toBeVisible();
  const archive=await actions.locator('a').boundingBox(),toggle=await actions.locator('button').boundingBox();
  expect(toggle.x-archive.x-archive.width).toBeGreaterThanOrEqual(12);
  await actions.locator('button').click();
  await expect(page.locator('#grid')).toHaveClass(/folio-list/);
  const playback=page.locator('#featuredPlayback');
  await expect(playback).toBeHidden();
  await page.emulateMedia({reducedMotion:'no-preference'});
  await playback.click({timeout:7000});
  await expect(playback).toHaveAccessibleName('Play featured slideshow');
  await playback.click();
  await expect(playback).toHaveAccessibleName('Pause featured slideshow');
  await page.locator('#inquiryForm textarea').fill('Hello there');
  await expect(page.locator('#messageCount')).toHaveText('11 / 5,000');
  await page.locator('#inquiryForm').evaluate(form=>form.reset());
  await expect(page.locator('#messageCount')).toHaveText('0 / 5,000');
});
test('named menus resolve header, nested links, visibility and footer',async({page,baseURL},info)=>{
  const make=(id,location,items)=>({id,name:id,styles:{locations:[location]},items});
  const settings={menuSets:[
    make('Base','DEFAULT',[{label:'General',url:'/'}]),
    make('Home links','HOME',[{label:'Portfolio',url:'/work.html',children:[{label:'Identity',url:'/work.html?category=Identity'}]},
      {label:'Wide only',url:'/services',tablet:false,mobile:false}]),
    make('Footer','FOOTER',[{label:'Get in touch',url:'/#contact'}])
  ]};
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.origin!==baseURL)return route.abort();
    if(url.pathname.startsWith('/api/'))return route.fulfill({json:{settings,projects:rows,content:[],brands:[],testimonials:[]}});
    return route.continue();
  });
  await page.goto('/');
  const mobile=page.viewportSize().width<=1024;
  await page.locator('.desktop-nav[data-managed]').waitFor({state:'attached'});
  if(mobile)await page.locator('.menu-toggle').click();
  const nav=page.locator(mobile?'.mobile-menu nav':'.desktop-nav');
  await expect(nav.getByText('Portfolio',{exact:true})).toBeVisible();
  await expect(nav.getByText('Wide only')).toBeVisible({visible:info.project.name==='1440'});
  if(mobile)await nav.locator('.ms-toggle').click();
  else await nav.getByText('Portfolio',{exact:true}).hover();
  await expect(nav.getByText('Identity',{exact:true})).toBeVisible();
  await page.screenshot({path:'test-results/menu-live-fixture-'+info.project.name+'.png'});
  await expect(page.locator('.ms-footer .ms-link')).toHaveAttribute('href','/#contact');
  await page.goto('/work.html');
  await expect(page.locator('.desktop-nav .ms-link')).toHaveText('General');
});
const rows=['eyeshadow-pink','premium-a-plus','eyelash','makeup-brushes'].map((slug,i)=>({
  slug,client:"Fixture",id:i+1,title:['Colour in motion','A+ editorial','Eyelash collection','Makeup brushes'][i],
  category:i?'Amazon':'Identity',type:'Design',year:2025-i,body:'## Designing for clarity\n\nA clear hierarchy guides the eye.\n\n'.repeat(10),
  excerpt:'Finding the right balance between product, colour and type.',
  coverImage:'/assets/case-studies/behance/'+slug+'/cover.webp'
}));
const routes={'/':'index','/work.html':'work','/blog.html':'blog','/services':'services','/work/eyeshadow-pink':'project','/journal/eyeshadow-pink':'blog','/hire':'hire','/studio':'studio','/creative-lab':'creative-lab','/404.html':'404'};
for(const [path,file] of Object.entries(routes)) test('public layout '+path, async({page,baseURL},info)=>{
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.origin!==baseURL)return route.abort();
    if(url.pathname.startsWith('/api/'))return route.fulfill({json:{projects:rows,project:{...rows[0],projectBlocks:[{type:'BEFORE_AFTER',data:{beforeUrl:rows[0].coverImage,afterUrl:rows[1].coverImage}}]},nextProject:rows[1],content:rows,settings:{aboutConfig:{servicesLanding:{estimator:{enabled:true,currency:'USD',packages:[{name:'Sample',unitPrice:15,description:'Test',days:5}]}}},availability:false,availabilityLabel:'Available',themeConfig:{motionScale:0,radiusBase:14}},brands:[{name:'Fixture'}],testimonials:[]}});
    if(url.pathname===path)return route.fulfill({path:'portfolio/'+file+'.html'});
    return route.continue();
  });
  await page.goto(path);
  if(info.project.name==='1440'&&file!=='404'){
    const trigger=page.locator('.services-group a');
    const panel=page.locator('#serviceShortcuts');
    await trigger.hover({timeout:8000});
    await expect(trigger).toHaveCSS('border-top-color','rgba(0, 0, 0, 0)');
    await expect(trigger).toHaveCSS('background-color','rgba(0, 0, 0, 0)');
    await expect(panel).toBeVisible();
    await panel.locator('a').first().hover();
    await page.mouse.move(10,350);
    await expect(panel).toBeHidden();
  }
  if(file==='services'){
    await page.locator('#servicesDeviceImage[src]').evaluate(img=>img.decode());
    await expect(page.locator('#estimate')).toHaveCount(0);
    await expect(page.locator('#servicesActions a')).toHaveText('Request a quote ↗');
    await expect(page.locator('body')).not.toContainText('USD 15');
  }
  if(file==='work'){
    await page.selectOption('#archiveSort','oldest');
    await expect(page.locator('.archive-year-label span').first()).toHaveText('2022');
    await page.selectOption('#archiveSort','title');
    await expect(page.locator('.archive-card h2').first()).toHaveText('A+ editorial');
  }
  if(path==='/blog.html'){
    await page.getByRole('button',{name:'Next story →'}).click();
    await expect(page.locator('.blog-card h2').first()).toHaveText('A+ editorial');
    await page.fill('.journal-tools input','brushes');
    await expect(page.locator('.blog-card')).toHaveCount(1);
    await page.fill('.journal-tools input','');
  }
  if(path.startsWith('/journal/')||file==='project')await expect(page.locator('.folio-actions')).toBeVisible();
  if(file==='index'){
    await expect(page.locator('.hero-availability')).toHaveText('Currently booked');
    await expect(page.locator('.brand-logo a').first()).toHaveAttribute('href','/work/eyeshadow-pink');
    await expect(page.locator('html')).toHaveAttribute('data-motion','off');
  }
  if(file==='index')await expect(page.locator('.hero-prints a')).toHaveCount(2);
  await page.evaluate(()=>document.fonts.ready);
  if(file==='work')await page.locator('.archive-card img').evaluateAll(images=>Promise.all(images.slice(0,2).map(img=>img.decode())));
  if(path.startsWith('/journal/'))await page.locator('.article-cover').evaluate(img=>img.decode());
  if(file==='project')await page.locator('.project-detail-hero').evaluate(img=>img.decode());
  await page.screenshot({path:info.outputPath('page.png'),animations:'disabled'});
  if(path.startsWith('/journal/')){
    await page.getByRole('button',{name:'Bookmark'}).click();
    await expect(page.getByRole('button',{name:'Bookmarked ✓'})).toBeVisible();
    await page.locator('.reading-tools summary').click();
    await expect(page.locator('.reading-tools a')).toHaveCount(10);
    await page.locator('.reading-tools').screenshot({path:info.outputPath('reader.png')});
  }
  if(file==='index'){
    await page.mouse.move(180,320);
    await expect(page.locator('.hero')).not.toHaveAttribute('style',/--spot-x/);
    if(info.project.name==='1440'){
      await page.emulateMedia({reducedMotion:'no-preference'});
      await page.evaluate(()=>window.PortfolioTheme.apply({motionScale:1}));
      await page.mouse.move(420,420);
      await expect(page.locator('.hero')).toHaveAttribute('style',/--spot-x/);
      await page.emulateMedia({reducedMotion:'reduce'});
      await expect(page.locator('.hero')).not.toHaveAttribute('style',/--spot-x/);
    }
    await page.locator('.ai-assistant-launcher').click();
    await page.route('**/api/public/assistant',route=>route.fulfill({json:{answer:'**Design** <b>text</b>'}}));
    await page.fill('#aiAssistantInput','Services');
    await page.keyboard.press('Enter');
    await expect(page.locator('.ai-assistant-message-bot strong')).toHaveText('Design');
    await expect(page.locator('.ai-assistant-message-bot').last()).toHaveText('Design <b>text</b>');
    await page.keyboard.press('Escape');
    await expect(page.locator('#aiAssistantPanel')).toBeHidden();
    await expect(page.locator('.ai-assistant-launcher')).toBeFocused();
    await page.locator('.ai-assistant-launcher').click();
    await page.getByText('REQUEST QUOTE ↗').click();
    await page.fill('.mh-brief textarea','A sample project');
    await page.fill('.mh-brief [name=amount]','Example budget');
    await page.locator('.mh-brief').screenshot({path:info.outputPath('brief.png')});
    await page.getByText('Review in Contact ↗').click();
    await expect(page.locator('#inquiryForm [name=message]')).toHaveValue(/A sample project.*Example budget/s);
  }
  if(file==='creative-lab'){
    await page.locator('#typePair summary').click();
    await page.selectOption('#pairHeading',{label:'Georgia'});
    await expect(page.locator('#typePair [role=textbox]').first()).toHaveCSS('font-family','Georgia, serif');
    await page.locator('#typePair').screenshot({path:info.outputPath('pair.png')});
    await page.click('#savePair');
    await page.click('#swapPair');
    await page.click('#loadPair');
    await expect(page.locator('#pairHeading')).toHaveValue('Georgia');
    await page.click('#pairLight');
    await page.click('#pairNarrow');
    await expect(page.locator('.pair-canvas')).toHaveClass(/light narrow/);
    await page.fill('#bodySize','21');
    await expect(page.locator('#pairCode')).toHaveValue(/font-size: 21px/);
    await page.fill('#bodySize','55');
    await expect(page.locator('#copyPair')).toBeDisabled();
    await page.locator('#typePair summary').click();
    await page.locator('#imageBench summary').click();
    await page.locator('#imageBench input[type=file]').setInputFiles('portfolio'+rows[0].coverImage);
    await expect(page.locator('.bench-palette button')).toHaveCount(5);
    await page.selectOption('.image-layout','device');
    await expect(page.locator('#imageBench output')).toContainText('1080 × 1350');
    await expect(page.locator('.bench-preview a')).toHaveAttribute('href',/^blob:/);
    await page.locator('#imageBench').screenshot({path:info.outputPath('bench.png')});
    await page.selectOption('.image-layout','custom');
    await page.fill('.image-width','640');
    await page.fill('.image-height','480');
    await page.selectOption('.image-format','image/png');
    await page.selectOption('.image-background','transparent');
    await expect(page.locator('#imageBench output')).toContainText('640 × 480',{timeout:20000});
    await expect(page.locator('.bench-preview a')).toHaveAttribute('download',/\.png$/);
    await expect(page.locator('.bench-preview a')).toHaveAttribute('href',/^blob:/);
    const png=await page.locator('.bench-preview a').evaluate(async a=>{
      const blob=await (await fetch(a.href)).blob();
      const bitmap=await createImageBitmap(blob);
      const ctx=document.createElement('canvas').getContext('2d');
      ctx.drawImage(bitmap,0,0);
      return [blob.type,bitmap.width,bitmap.height,ctx.getImageData(0,0,1,1).data[3]];
    });
    expect(png).toEqual(['image/png',640,480,0]);
    await page.selectOption('.image-format','image/webp');
    await expect(page.locator('.bench-preview a')).toHaveAttribute('download',/\.webp$/);
    await page.locator('.image-compare-range').press('Home');
    await expect(page.locator('.image-compare-label.after')).toBeHidden();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize().width);
  }
  if(file==='project'){
    await page.getByRole('button',{name:'Save project'}).click();
    await expect(page.getByRole('button',{name:'Saved ✓'})).toBeVisible();
    const slider=page.locator('.compare input');
    await slider.focus();
    await slider.press('ArrowRight');
    await expect(slider).toHaveValue('51');
    await page.locator('.compare').screenshot({path:info.outputPath('compare.png')});
    await page.locator('.project-detail-hero').click();
    await expect(page.locator('.image-viewer.open')).toBeVisible();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Escape');
  }
  if(file==='services'){
    await page.locator('#servicesActions a').click();
    await expect(page.locator('#inquiryForm textarea[name=message]')).toHaveValue(/I would like a quote for/);
  }
  expect(errors).toEqual([]);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(2);
});

test('services editor round trips a package without changing sibling settings',async({page})=>{
  let settings={aboutConfig:{sibling:'preserved'}};
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.route('**/api/admin/maintenance/settings',route=>route.fulfill({json:{settings}}));
  await page.route('**/api/admin/maintenance/site-config',async route=>{
    if(route.request().method()==='PATCH')settings=route.request().postDataJSON();
    await route.fulfill({json:{settings}});
  });
  await page.route('**/fixture',route=>route.fulfill({contentType:'text/html',body:'<body class="cms-workspace-active"><div id="studioProfileWorkspace"></div><script src="/cms-workspace-ready.js"></script><script src="/admin-services-landing.js"></script>'}));
  await Promise.all([page.waitForResponse('**/api/admin/maintenance/settings'),page.goto('/fixture')]);
  await page.getByText('PRIVATE PACKAGE NOTES',{exact:true}).click();
  await expect(page.locator('#servicesEstimatorEnabled')).toBeDisabled();
  await page.selectOption('#servicesEstimatorCurrency','BDT');
  await page.click('#addServicesEstimatorPackage');
  for(const [key,value] of Object.entries({name:'Test package',description:'Example',unitPrice:'240',days:'7'}))
    await page.locator('[data-estimator-field="'+key+'"]').fill(value);
  await page.click('#saveServicesLanding');
  await expect(page.locator('#servicesLandingMessage')).toContainText('Services presentation saved');
  await expect.poll(()=>settings.aboutConfig.servicesLanding?.estimator?.packages[0]?.unitPrice).toBe(240);
  expect(settings.aboutConfig.servicesLanding.estimator.enabled).toBe(false);
  expect(settings.aboutConfig.sibling).toBe('preserved');
  await page.reload();
  await expect(page.locator('#servicesEstimatorCurrency')).toHaveValue('BDT');
  await expect(page.locator('[data-estimator-field="days"]')).toHaveValue('7');
  expect(errors).toEqual([]);
});

test.describe('Selected work links',()=>{
test.use({hasTouch:true});
test('hero cards open the matching project from the image and caption',async({page,baseURL},info)=>{
  const touch=page.viewportSize().width===390;
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.origin!==baseURL)return route.abort();
    if(url.pathname.startsWith('/work/'))return route.fulfill({path:'portfolio/project.html'});
    if(url.pathname.startsWith('/api/'))return route.fulfill({json:{
      projects:rows,project:rows.find(row=>url.pathname.endsWith('/'+row.slug)),
      brands:[],testimonials:[],content:[],settings:{heroConfig:{printFirst:'3',printSecond:'2'}}
    }});
    return route.continue();
  });
  for(const [index,project] of [rows[2],rows[1]].entries()){
    for(const part of ['img','span']){
      await page.goto('/');
      const card=page.locator('.hero-prints a').nth(index);
      await expect(card).toHaveAttribute('href','/work/'+project.slug);
      await card.scrollIntoViewIfNeeded();
      if(!index&&part==='img')await page.locator('.hero-prints').screenshot({path:info.outputPath('cards.png')});
      const target=card.locator(part);
      if(touch)await target.tap({timeout:4000});
      else await target.click({timeout:4000});
      await expect(page).toHaveURL('/work/'+project.slug);
      await expect(page.locator('#projectDetail')).toContainText(project.title);
    }
  }
});

});
test('conversion order, public tools, FAQ and service shortcuts',async({page,baseURL},info)=>{
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  const projects=Array.from({length:9},(_,index)=>({...rows[index%rows.length],id:index+1,slug:'sample-'+index}));
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.origin!==baseURL)return route.abort();
    if(!url.pathname.startsWith('/api/'))return route.continue();
    return route.fulfill({json:{settings:{},content:rows.map(item=>({...item,status:'PUBLISHED'})),brands:[],testimonials:[],projects,
      tools:[{publishedSlug:'palette',title:'Palette',productStatus:'LIVE'}],
      services:[{serviceId:'amazon-commerce',title:'Amazon & e-commerce creative'},
        {serviceId:'brand-systems',title:'Brand visual systems'},
        {serviceId:'digital-experiences',title:'Digital experiences'}]}});
  });
  await page.goto('/');
  await expect(page.locator('#grid .project-card')).toHaveCount(6);
  await expect(page.locator('#creativeLabTeaserGrid a')).toHaveAttribute('href','/creative-lab/palette');
  const journalViewport=page.locator('.journal-carousel-viewport');
  const journalCard=journalViewport.locator('.journal-preview-card').first();
  await journalCard.hover();
  await page.waitForTimeout(350);
  await expect(journalCard).not.toHaveCSS('transform','none');
  const journalBounds=await Promise.all([journalViewport.boundingBox(),journalCard.boundingBox()]);
  expect(journalBounds[1].y).toBeGreaterThanOrEqual(journalBounds[0].y);
  await journalViewport.screenshot({path:info.outputPath('journal-hover.png'),animations:'disabled'});
  const order=await page.locator('main > *').evaluateAll(nodes=>nodes.map(el=>el.id));
  const sequence=['work','services','trust','process','about','skills','tools','creative-lab-teaser','journal-preview','faq','contact','special','amazon','stackedSliderModules'];
  expect(order.filter(id=>sequence.includes(id))).toEqual(sequence);
  for(const key of ['#why-work','#editorialModules','.statement'])await expect(page.locator(key)).toBeHidden();
  await expect(page.locator('.desktop-nav a[href="/services"]')).toHaveCount(1);
  await page.locator('body:not([data-nav-pending]) .desktop-nav[data-managed] .services-expand').waitFor({state:'attached'});
  await page.locator('.services-expand:visible, .menu-toggle:visible').first().waitFor();
  if(await page.locator('.services-expand').isVisible()){
    await page.locator('.services-group a').hover();
    await expect(page.locator('#serviceShortcuts a[href="/services/amazon-ecommerce"]')).toBeVisible();
    await expect(page.locator('#serviceShortcuts a')).toHaveCount(5);
    const label=await page.locator('.services-group a').boundingBox();
    const arrow=await page.locator('.services-expand svg').boundingBox();
    expect(Math.abs(label.y+label.height/2-arrow.y-arrow.height/2)).toBeLessThan(2);
    await page.screenshot({path:'test-results/services-menu-'+info.project.name+'.png',clip:{x:0,y:0,width:page.viewportSize().width,height:364}});
    await page.locator('#serviceShortcuts a').nth(1).hover();
    await page.mouse.move(10,360);
    await expect(page.locator('#serviceShortcuts')).toBeHidden();
    await page.locator('.services-expand').click();
    await expect(page.locator('#serviceShortcuts')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#serviceShortcuts')).toBeHidden();
  }else{
    await page.locator('.menu-toggle').click();
    await expect(page.locator('.mobile-menu a[href="/services"]')).toBeVisible();
    const link = page.locator('.mobile-menu nav a[href="/services"]').first();
    expect(await link.evaluate(el=>el.scrollWidth<=el.clientWidth && el.offsetHeight<80)).toBeTruthy();
    await page.screenshot({path:'test-results/services-menu-'+info.project.name+'.png'});
    await page.locator('.menu-toggle').click();
  }
  await page.locator('#faq summary').nth(1).click();
  await expect(page.locator('#faq details[open] p')).toBeVisible();
  await page.locator('#faq').screenshot({path:info.outputPath('faq.png')});
  await page.evaluate(()=>window.HomepageStudioRuntime.applyLayout({preview:true,layout:{blocks:[
    {id:'work',type:'HOME_SECTION',data:{sectionKey:'selected_work',primaryLabel:'Browse all',primaryUrl:'/work.html?from=selected'}},
    {id:'faq',type:'HOME_SECTION',data:{sectionKey:'faq',description:'Ask a question.'}}
  ]}}));
  const archive=page.locator('#work .work-view-actions > a');
  await expect(archive).toHaveText('Browse all');
  await expect(archive).toHaveAttribute('href','/work.html?from=selected');
  await page.locator('#work .work-library-tools').screenshot({path:info.outputPath('archive.png')});
  await expect(page.locator('#faq .section-head a')).toHaveAttribute('href','#contact');
  expect(errors).toEqual([]);
});

test('work directions preserve the category query before scrolling to results',async({page,baseURL})=>{
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.origin!==baseURL)return route.abort();
    if(url.pathname.startsWith('/api/'))return route.fulfill({json:{settings:{},projects:rows}});
    return route.continue();
  });
  await page.goto('/work.html');
  const category=page.locator('.work-directions a').filter({hasText:'Amazon'});
  await category.click();
  await expect(page).toHaveURL(/work\.html\?category=Amazon#archiveResults/);
  await expect(page.locator('#archiveCategory')).toHaveValue('Amazon');
  await expect(page.locator('#archiveResults .archive-card')).toHaveCount(3);
});

test('HTTPS studio keeps rendering when optional booking is absent',async({page})=>{
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.origin!=='https://portfolio.test')return route.abort();
    if(url.pathname.startsWith('/api/'))return route.fulfill({json:{profile:{bookingAction:null},projects:rows,services:[],testimonials:[],settings:{}}});
    if(url.pathname==='/studio')return route.fulfill({path:'portfolio/studio.html'});
    if(/^\/[\w.-]+\.(js|css)$/.test(url.pathname))return route.fulfill({path:'portfolio'+url.pathname});
    return route.abort();
  });
  await page.goto('https://portfolio.test/studio');
  await expect(page.locator('#studioFaqs details')).toHaveCount(6);
  await expect(page.locator('#studioProjects .recruiter-project')).toHaveCount(3);
  expect(errors).toEqual([]);
});

test('hero cards respect the saved display controls',async({page,baseURL})=>{
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.origin!==baseURL)return route.abort();
    if(url.pathname.startsWith('/api/'))return route.fulfill({json:{projects:rows,brands:[],testimonials:[],content:[],settings:{heroConfig:{printCount:'1',printFirst:'3',printCards:[{icon:'STAR',x:8,rotation:12,image:'/admin-cover-placeholder.svg'}],printMotion:'STILL',printLabel:'Design shelf',showMobilePrints:false}}}});
    return route.continue();
  });
  await page.goto('/');
  const cards=page.locator('.hero-prints');
  await expect(cards).toHaveAttribute('data-label','Design shelf');
  await expect(cards.locator('a')).toHaveCount(1);
  await expect(cards.locator('a')).toContainText('Eyelash collection');
  await expect(cards.locator('.print-symbol')).toHaveText('✦');
  await expect(cards.locator('img')).toHaveAttribute('src','/admin-cover-placeholder.svg');
  await expect(cards.locator('a')).toHaveCSS('--print-rotation','12deg');
  await expect(cards).toHaveCSS('animation-name','none');
  if(page.viewportSize().width<=800)await expect(cards).toBeHidden();
  else await expect(cards).toBeVisible();
});

test('saved section order keeps the hero first and respects disabled modules',async({page,baseURL})=>{
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.origin!==baseURL)return route.abort();
    if(url.pathname==='/api/public/homepage')return route.fulfill({json:{
      sections:['hero','brands','featured_slider','capabilities','selected_work','contact'].map(key=>({key,enabled:true})),
      disabledKeys:['trust','process','amazon']
    }});
    if(url.pathname.startsWith('/api/'))return route.fulfill({json:{settings:{},projects:rows,content:rows,brands:[],testimonials:[]}});
    return route.continue();
  });
  await page.goto('/');
  await expect(page.locator('main > #trust')).toHaveAttribute('data-home-disabled','true');
  for(const id of ['trust','process','amazon'])await expect(page.locator('#'+id)).toBeHidden();
  const order=await page.locator('main > section,main > #stackedSliderModules').evaluateAll(elements=>elements.map(el=>el.id||el.classList[0]));
  expect(order[0]).toBe('hero');
  expect(order.indexOf('stackedSliderModules')).toBe(order.indexOf('special')+1);
  expect(order.indexOf('services')).toBeLessThan(order.indexOf('work'));
  expect(order.indexOf('journal-preview')).toBeLessThan(order.indexOf('contact'));
  await page.evaluate(()=>window.HomepageStudioRuntime.applyLayout({live:true,layout:{
    blocks:['hero','featured_slider','tools','selected_work','contact'].map(sectionKey=>({
      id:sectionKey,type:'HOME_SECTION',enabled:true,data:{sectionKey}
    }))
  }}));
  await expect(page.locator('main > .hero + #special + #stackedSliderModules + #tools + #work')).toHaveCount(1);
  await expect(page.locator('main > #trust')).toBeHidden();
});

test('homepage story and motion preferences',async({page,baseURL},info)=>{
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.origin!==baseURL)return route.abort();
    if(url.pathname.startsWith('/api/'))return route.fulfill({json:{
      projects:rows,content:rows,brands:[],settings:{themeConfig:{motionScale:1}},
      testimonials:rows.map(({title,excerpt})=>({client:'Fixture '+title,quote:excerpt,role:'Layout test'}))
    }});
    return route.continue();
  });
  await page.goto('/');
  await expect(page.locator('.hero-prints a')).toHaveCount(2);
  await expect(page.locator('.type-caret')).toBeHidden();
  await expect(page.locator('#grid .project-card').first()).toBeVisible();
  await expect(page.locator('#testimonials .testimonial-card').first()).toBeVisible();
  await expect(page.locator('#testimonials .testimonial-summary strong')).toHaveText('04');
  await expect(page.locator('#testimonials .testimonial-stars')).toHaveCount(0);
  await expect(page.locator('[data-testimonial-pause]')).toBeHidden();
  await page.locator('[data-testimonial-next]').click();
  await expect(page.locator('.testimonial-controls span')).toHaveText('02 / 04');
  for(const id of ['work','trust','process','testimonials']){
    const section=page.locator('#'+id);
    await expect(section).toBeVisible();
    await section.evaluate(el=>window.scrollTo({top:el.offsetTop-95,behavior:'instant'}));
    await page.screenshot({path:info.outputPath(id+'.png'),animations:'disabled'});
    expect(await section.evaluate(el=>el.getBoundingClientRect().right)).toBeLessThanOrEqual(Number(info.project.name)+1);
  }
  await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.locator('.hero-bottom').evaluate(el=>Promise.all(el.getAnimations().map(a=>a.finished)));
  await page.evaluate(()=>window.setHeroTypewriterConfig({phrases:['ONE','A LONGER CREATIVE INTRODUCTION'],typeSpeed:25,typeRandom:0,startDelay:0,pause:550,eraseSpeed:10,nextDelay:20}));
  const intro=page.locator('.typewriter-output');
  await expect(intro).toHaveText('ONE');
  const top=(await page.locator('.hero-bottom').boundingBox()).y;
  await expect(intro).toHaveText(/A LONGER CREATIVE/);
  expect(Math.abs((await page.locator('.hero-bottom').boundingBox()).y-top)).toBeLessThan(2);
  if(info.project.name==='1440'){
    await page.mouse.move(245,285);
    await expect(page.locator('.hero')).toHaveAttribute('style',/--card-dx/);
    await expect.poll(()=>page.locator('.hero-prints a').first().evaluate(el=>parseFloat(getComputedStyle(el).translate))).toBeLessThan(-1);
    const cards=page.locator('.hero-prints a');
    const front=cards.last();
    await front.hover({position:{x:125,y:65}});
    await expect(front).toHaveAttribute('style',/--tilt-y/);
    await expect.poll(()=>front.evaluate(el=>getComputedStyle(el,'::after').opacity)).toBe('1');
    await expect(front).toHaveCSS('transform',/matrix3d/);
    const box=await page.locator('.hero-prints').boundingBox();
    await page.screenshot({path:'test-results/hero-tilt.png',clip:{x:box.x-45,y:box.y-65,width:box.width+90,height:box.height+130}});
    await page.mouse.move(200,300);
    await expect(front).not.toHaveAttribute('style',/--tilt-y/);
    await cards.first().focus();
    await page.keyboard.press('Tab');
    await expect(front).toBeFocused();
    await expect(front).toHaveCSS('z-index','4');
  }
  await page.evaluate(()=>window.PortfolioTheme.apply({motionScale:0}));
  await expect(intro).toHaveText('ONE');
  await expect(page.locator('.type-caret')).toBeHidden();
  await expect(page.locator('.hero')).not.toHaveAttribute('style',/--card-dx/);
  expect(errors).toEqual([]);
});

test('testimonial playback resumes from the focused play button',async({page,baseURL},info)=>{
  test.skip(info.project.name!=='1440','Desktop keyboard interaction');
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.origin!==baseURL)return route.abort();
    if(!url.pathname.startsWith('/api/'))return route.continue();
    return route.fulfill({json:{projects:rows,content:[],brands:[],
      settings:{sliderConfig:{testimonialCarousel:{auto:false,interval:3,average:'4.7'}}},
      testimonials:rows.map(row=>({client:'Test fixture',quote:row.title}))}});
  });
  await page.goto('/');
  await expect(page.locator('.testimonial-summary strong')).toHaveText('4.7');
  const toggle=page.locator('[data-testimonial-pause]');
  await expect(toggle).toHaveText('PLAY');
  await toggle.press('Enter');
  await expect(toggle).toHaveText('PAUSE');
  await expect(page.locator('.testimonial-controls span')).toHaveText('02 / 04',{timeout:6500});
  await toggle.press('Enter');
  await expect(toggle).toHaveText('PLAY');
});

test('Skills and Tools retain mobile gutters with CMS labels',async({page,baseURL},info)=>{
  const skillsConfig=['TOOL','CORE'].flatMap(kind=>['Adobe Photoshop','Visual Identity','LongUnbrokenCustomLabelForNarrowScreens'].map(name=>({name,kind,category:'Design / Production',description:'A short supporting description.'})));
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.origin!==baseURL)return route.abort();
    if(url.pathname.startsWith('/api/'))return route.fulfill({json:{projects:rows,settings:{skillsConfig},brands:[],testimonials:[]}});
    return route.continue();
  });
  await page.goto('/');
  for(const width of info.project.name==='390'?[390,320,430]:[+info.project.name]){
    await page.setViewportSize({width,height:900});
    for(const id of ['tools','skills']){
      const section=page.locator('#'+id);
      await expect(section).toContainText('LongUnbrokenCustomLabelForNarrowScreens',{timeout:15000});
      await expect(section.locator('.skill-card')).toHaveCount(3);
      await section.evaluate(el=>window.scrollTo({top:el.offsetTop-84,behavior:'instant'}));
      await page.screenshot({path:info.outputPath(id+width+'.png'),animations:'disabled'});
      const metrics=await section.evaluate(el=>[...el.querySelectorAll('.section-head>div,.section-head>p,.skills-grid,.skill-card,.skill-info')].map(node=>{
        const rect=node.getBoundingClientRect();
        return [Math.round(rect.left),Math.round(innerWidth-rect.right),node.scrollWidth-node.clientWidth];
      }));
      expect(Math.abs(metrics[2][0]-metrics[2][1])).toBeLessThan(2);
      if(width<=600){
        for(const [left,right] of metrics)expect.soft(Math.min(left,right)).toBeGreaterThanOrEqual(18);
        expect.soft(Math.abs(metrics[0][0]-metrics[2][0])).toBeLessThan(2);
      }
      for(const [, ,extra] of metrics.slice(3).filter((_,i)=>i%2===1))expect.soft(extra).toBeLessThanOrEqual(1);
    }
  }
});

test('project lightbox zoom, pan, focus and navigation',async({page,baseURL},info)=>{
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.origin!==baseURL)return route.abort();
    if(url.pathname.startsWith('/api/'))return route.fulfill({json:{project:{...rows[0],gallery:rows.slice(1,3).map(item=>({url:item.coverImage,alt:item.title}))},nextProject:rows[3],settings:{}}});
    if(url.pathname.startsWith('/work/'))return route.fulfill({path:'portfolio/project.html'});
    return route.continue();
  });
  await page.goto('/work/eyeshadow-pink');
  const hero=page.locator('.project-detail-hero');
  await hero.press('Enter');
  const dialog=page.getByRole('dialog',{name:'Image viewer'});
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('.image-viewer-count')).toHaveText('01 / 03');
  await expect(dialog.locator('.image-viewer-close')).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(dialog.locator('.viewer-zoom')).toBeFocused();
  await page.keyboard.press('Enter');
  const stage=dialog.locator('.viewer-stage');
  await expect.poll(()=>stage.evaluate(el=>el.scrollTop)).toBeGreaterThan(0);
  const top=await stage.evaluate(el=>el.scrollTop);
  await page.screenshot({path:info.outputPath('zoom.png')});
  await page.keyboard.press('ArrowDown');
  await expect.poll(()=>stage.evaluate(el=>el.scrollTop)).toBeGreaterThan(top);
  await expect(dialog.locator('.image-viewer-count')).toHaveText('01 / 03');
  await dialog.getByRole('button',{name:'Fit'}).click();
  await page.keyboard.press('ArrowLeft');
  await expect(dialog.locator('.image-viewer-count')).toHaveText('03 / 03');
  await dialog.getByRole('button',{name:'Next image'}).click();
  await expect(dialog.locator('.image-viewer-count')).toHaveText('01 / 03');
  await page.screenshot({path:info.outputPath('viewer.png')});
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(hero).toBeFocused();
});

test('project breakdown and related work use public CMS content',async({page,baseURL},info)=>{
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const path='/work/'+rows[0].slug;
  let legacy=false;
  await page.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{window.testHex=text}}}));
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.origin!==baseURL)return route.abort();
    if(url.pathname===path)return route.fulfill({path:'portfolio/project.html'});
    if(!url.pathname.startsWith('/api/'))return route.continue();
    const project={...rows[0],challenge:'Organise the collection.',approach:'Start with colour.',projectBlocks:legacy?[]:[
      {type:'GALLERY',data:{items:[{url:'assets/demo-brand.svg'}]}},
      {type:'DESIGN_DECISIONS',data:{items:[{title:'Hierarchy',description:'Lead with the product.'},{title:'Colour & contrast',description:'Group the shades by tone.'}]}},
      {type:'DESIGN_SYSTEM',data:{items:[{label:'Accent',value:'#C6FF4C'},{label:'Ink',value:'#131A14'},{label:'Typeface',value:'Space Grotesk'}]}},
      {type:'DESIGN_DECISIONS',enabled:false,data:{items:[{title:'Hidden decision'}]}}
    ]};
    return route.fulfill({json:{settings:{},project,nextProject:rows[3],relatedProjects:legacy?[]:rows.slice(1,3)}});
  });
  await page.goto(path);
  await expect(page.locator('.case-gallery img').first()).toHaveAttribute('src','/assets/demo-brand.svg');
  const breakdown=page.locator('.design-breakdown');
  await expect(breakdown.locator('summary')).toHaveCount(2);
  await breakdown.locator('summary').last().press('Enter');
  await expect(breakdown.getByText('Group the shades by tone.')).toBeVisible();
  await expect(page.getByText('Hidden decision')).toHaveCount(0);
  await page.locator('.design-color').first().click();
  expect(await page.evaluate(()=>window.testHex)).toBe('#C6FF4C');
  await expect(page.locator('.related-work a')).toHaveCount(2);
  await expect(page.locator('.related-work a').first()).toHaveAttribute('href','/work/premium-a-plus');
  await expect(page.locator('.next-project')).toHaveAttribute('href','/work/makeup-brushes');
  for(const selector of ['.design-breakdown','.related-work']){
    await page.locator(selector).evaluate(el=>window.scrollTo({top:el.getBoundingClientRect().top+scrollY-104,behavior:'instant'}));
    if(selector==='.related-work')await page.locator('.related-cover img').evaluateAll(images=>Promise.all(images.map(img=>img.decode())));
    await page.screenshot({path:info.outputPath(selector.slice(1)+'.png'),animations:'disabled'});
  }
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
  legacy=true;
  await page.reload();
  await expect(breakdown.getByText('Organise the collection.')).toBeVisible();
  await expect(page.locator('.related-work')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('collection quick saves, filters and service navigation',async({page,baseURL},info)=>{
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.origin!==baseURL)return route.abort();
    if(url.pathname==='/services')return route.fulfill({path:'portfolio/services.html'});
    if(url.pathname.startsWith('/api/'))return route.fulfill({json:{
      settings:{},content:rows,projects:rows,services:[{serviceId:'branding',title:'Brand identity',summary:'Visual direction',deliverables:['Guidelines']}],
      faqs:[{question:'How do we start?',answer:'Send a brief.'},{question:'What should I include?',answer:'Share your timeline.'}]
    }});
    return route.continue();
  });
  for(const [path,save,filter,card] of [['/work.html','[data-save-work]','Saved projects','.archive-card'],['/blog.html','[data-save-story]','Bookmarks','.blog-card']]){
    await page.goto(path);
    const first=page.locator(save).first();
    await first.click();
    await expect(first).toHaveAttribute('aria-pressed','true');
    await page.reload();
    await expect(first).toHaveAttribute('aria-pressed','true');
    await page.getByRole('button',{name:filter,exact:true}).click();
    await expect(page.locator(card)).toHaveCount(1);
    if(path==='/work.html')await page.locator('#archiveMode').click();
    await first.click();
    await expect(page.locator(card)).toHaveCount(0);
    await page.getByRole('button',{name:'Clear filters'}).click();
    await expect(page.locator(card)).toHaveCount(rows.length);
    await expect(first).toHaveAttribute('aria-pressed','false');
    expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
  }
  await page.goto('/services');
  await expect(page.locator('#servicesJump')).toBeVisible();
  await expect(page.locator('#servicesJump a[href="#servicesProcessSection"]')).toHaveCount(0);
  await page.locator('#servicesActions a[href="#servicesCatalogSection"]').click();
  await expect(page.locator('#servicesCatalog h3').first()).toBeInViewport();
  await page.locator('#servicesJump a[href="#servicesFaqSection"]').click();
  await page.locator('#servicesFaq summary').first().click();
  await page.locator('#servicesFaq summary').last().click();
  await expect(page.locator('#servicesFaq details[open]')).toHaveCount(1);
  await expect(page.locator('#servicesFaq details[open] p')).toHaveText('Share your timeline.');
  await expect(page.locator('#servicesJump .is-quote')).toHaveAttribute('href',/quote=1#contact/);
  await page.screenshot({path:info.outputPath('faq.png'),animations:'disabled'});
  expect(errors).toEqual([]);
});

test('About and Skills land below the header from Work and after layout shifts',async({page,baseURL})=>{
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.origin!==baseURL)return route.abort();
    if(url.pathname.startsWith('/api/'))return route.fulfill({json:{settings:{},projects:rows,content:rows,brands:[],testimonials:[]}});
    return route.continue();
  });
  async function navigate(id){
    const mobile=page.locator('.menu-toggle').first();
    await page.locator('body:not([data-nav-pending]) .desktop-nav[data-managed]').waitFor({state:'attached'});
    await page.locator('.header').waitFor({state:'visible'});
    const small=await mobile.isVisible();
    if(small)await mobile.click();
    const link=page.locator((small?'.mobile-menu nav':'.desktop-nav')+' a[href$="#'+id+'"]').first();
    await link.click();
    await expect(page).toHaveURL(baseURL+'/#'+id);
    await page.locator('body:not([data-nav-pending]) .desktop-nav[data-managed]').waitFor({state:'attached'});
    await expect(page.locator('body')).toHaveAttribute('data-nav-section',id);
    await page.mouse.move(0,0);
    const gap=()=>page.locator('#'+id+' .section-head').evaluate(el=>Math.round(el.getBoundingClientRect().top-document.querySelector('.header').getBoundingClientRect().bottom));
    await expect.poll(gap,{timeout:6000}).toBeGreaterThanOrEqual(17);
    await expect.poll(gap,{timeout:6000}).toBeLessThanOrEqual(23);
    await page.evaluate(()=>{const spacer=document.createElement('div');spacer.style.height='240px';document.querySelector('main').prepend(spacer)});
    await expect.poll(async()=>Math.abs(await gap()-20),{timeout:5000}).toBeLessThanOrEqual(3);
    if(!small)await expect(page.locator('.desktop-nav a[href="/"]').first()).not.toHaveCSS('background-color','rgba(198, 255, 76, 0.1)');
  }
  await page.goto('/work.html');
  await navigate('about');
  await navigate('skills');
  await navigate('about');
  await page.mouse.wheel(0,480);
  await expect.poll(()=>page.locator('#about .section-head').evaluate(el=>el.getBoundingClientRect().top)).toBeLessThan(0);
});
test('homepage spotlight comparison and service quote',async({page,baseURL},info)=>{
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const projects=rows.map((row,i)=>({...row,featured:true,projectBlocks:[
    {type:'BEFORE_AFTER',enabled:false,data:{beforeUrl:'/a',afterUrl:'/b'}},
    {type:'BEFORE_AFTER',data:{beforeUrl:row.coverImage,after:{url:rows[1].coverImage}}}
  ]}));
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.origin!==baseURL)return route.abort();
    if(url.pathname==='/api/public/homepage')return route.fulfill({json:{sections:['hero','featured_slider','capabilities','contact'].map(key=>({key,enabled:true}))}});
    if(url.pathname.startsWith('/api/'))return route.fulfill({json:{projects,settings:{availability:true,availabilityLabel:'Open for commissions',sliderConfig:{autoplay:false}},brands:[],testimonials:[]}});
    if(url.pathname==='/')return route.fulfill({path:'portfolio/index.html'});
    return route.continue();
  });
  await page.goto('/');
  await expect(page.locator('.hero-availability')).toBeVisible();
  await page.screenshot({path:info.outputPath('hero.png')});
  const open=page.locator('.compare-open');
  await open.scrollIntoViewIfNeeded();
  await page.locator('#featuredSlider').screenshot({path:info.outputPath('spotlight.png')});
  await open.click({timeout:6000});
  const range=page.locator('.compare-canvas input');
  await range.press('ArrowRight');
  await expect(range).toHaveValue('51');
  await expect.poll(()=>page.locator('.compare-canvas img').evaluateAll(images=>images.every(image=>image.naturalWidth>0))).toBe(true);
  await page.screenshot({path:info.outputPath('compare.png')});
  await page.keyboard.press('Escape');
  await expect(range).toHaveCount(0);
  await page.locator('#featuredSlider').press('ArrowRight');
  await expect(open).toHaveCount(0);
  const service=page.locator('[data-service-item]').first();
  const trigger=service.locator('button').first();
  if(await trigger.getAttribute('aria-expanded')!=='true')await trigger.click();
  const title=(await service.locator('.service-title').innerText()).trim();
  await service.screenshot({path:info.outputPath('service.png')});
  expect(await service.evaluate(el=>el.querySelector('.service-quote').getBoundingClientRect().right<=el.getBoundingClientRect().right)).toBe(true);
  await page.locator('#inquiryForm textarea').evaluate(el=>el.value='Keep my message');
  await service.locator('.service-quote').click({timeout:5000});
  await expect(page.locator('#inquiryForm textarea')).toHaveValue('Keep my message');
  await expect(page.locator('#inquiryForm [name=intent]')).toHaveValue('CLIENT');
  expect((await page.locator('#inquiryForm [name=service]').inputValue()).toLowerCase()).toBe(title.toLowerCase());
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
  expect(errors).toEqual([]);
});

test('case chapters and results respect project settings',async({page,baseURL},info)=>{
  const path='/work/'+rows[0].slug;
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  const project={...rows[0],coverImage:'assets/demo-brand.svg',projectBlocks:[
    {type:'BEFORE_AFTER',data:{beforeUrl:rows[0].coverImage,afterUrl:rows[1].coverImage}},
    {type:'DESIGN_DECISIONS',data:{items:[{title:'Direction',description:'Fixture decision'}]}}
  ],resultMetrics:[
    {id:'a',label:'Page weight',value:'2.1',suffix:' MB',beforeValue:'4.8',afterValue:'2.1',publicNote:'Test fixture only',sourceNote:'Internal evidence'},
    {id:'b',label:'Errors',value:0,beforeValue:2,afterValue:0},
    {id:'c',label:'Hidden result',value:5,visible:false}
  ]};
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.origin!==baseURL)return route.abort();
    if(url.pathname===path)return route.fulfill({path:'portfolio/project.html'});
    if(url.pathname.startsWith('/api/'))return route.fulfill({json:{project,settings:{},nextProject:rows[2],relatedProjects:[rows[1]],reading:[{slug:'brush-guide',title:'Guide to brush images'}]}});
    return route.continue();
  });
  await page.goto(path);
  const article=page.locator('.project-detail');
  await expect(article.locator('.project-detail-hero')).toHaveAttribute('src','/assets/demo-brand.svg');
  const nav=article.locator('.case-chapters');
  await expect(nav.locator('a')).toHaveCount(4);
  await nav.screenshot({path:info.outputPath('chapters.png')});
  const results=article.locator('.case-results');
  await expect(results.locator('strong')).toHaveText(['2.1 MB','0']);
  await expect(article).not.toContainText('Internal evidence');
  await expect(article.locator('a[href*="intent=CLIENT"]')).toHaveCount(1);
  await expect(article.locator('.case-reading a')).toHaveAttribute('href','/journal/brush-guide');
  await expect(article.locator('.case-inquiry a')).toHaveAttribute('href',/quote=1&sourcePath=%2Fwork%2Feyeshadow-pink&projectTitle=Colour%20in%20motion&service=#contact/);
  await nav.getByText('Results ↓').click();
  await expect(results).toBeInViewport();
  await results.screenshot({path:info.outputPath('results.png')});
  await article.locator('.case-inquiry').screenshot({path:info.outputPath('inquiry.png')});
  const grip=article.locator('.compare-grip');
  // A lazy comparison image changes the grip height once its ratio is known.
  // Wait for that layout before measuring the drag coordinates.
  await article.locator('.compare img').evaluateAll(async images=>{
    await Promise.all(images.map(image=>{image.loading='eager';return image.decode()}));
  });
  await expect(async()=>{
    await grip.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
    await grip.hover({timeout:2000});
    await expect(grip).toBeInViewport({ratio:0.98,timeout:1000});
  }).toPass({timeout:15000});
  const box=await grip.boundingBox();
  expect(box.height).toBeLessThanOrEqual(page.viewportSize().height*.68+1);
  const comparison=article.locator('.compare');
  const bounds=await comparison.boundingBox();
  await grip.dragTo(comparison,{targetPosition:{x:bounds.width*.72,y:box.height/2}});
  expect(Number(await article.locator('.compare input').inputValue())).toBeGreaterThan(50);
  await article.locator('.compare').screenshot({path:info.outputPath('slider.png')});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
  project.projectBlocks.push({type:'METRICS',data:{metricIds:['b','unknown','b']}});
  await page.goto(path);
  await expect(results.locator('strong')).toHaveText(['0']);
  project.projectBlocks.at(-1).enabled=false;
  await page.reload();
  await expect(article.locator('.case-inquiry')).toBeVisible();
  await expect(results).toHaveCount(0);
  await expect(nav.getByText('Results ↓')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('guided inquiry keeps drafts and exposes the selected purpose',async({page,baseURL},info)=>{
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.origin!==baseURL)return route.abort();
    if(url.pathname.startsWith('/api/'))return route.fulfill({json:{
      settings:{},projects:rows.map(row=>({...row,title:row.title+' — Design collection'})),content:[],brands:[],testimonials:[]
    }});
    return route.continue();
  });
  await page.goto('/?intent=RECRUITER');
  const prints=page.locator('.hero-prints');
  await expect(prints.locator('a')).toHaveCount(2);
  await expect(prints).toHaveCSS('animation-name','none');
  await prints.scrollIntoViewIfNeeded();
  await page.screenshot({path:info.outputPath('prints.png')});
  const form=page.locator('#inquiryForm');
  const purpose=form.locator('.inquiry-purpose');
  await expect(purpose.getByText('Hiring')).toHaveAttribute('aria-pressed','true');
  await form.locator('textarea').fill('Please keep this message.');
  await purpose.getByText('A project').click();
  await expect(form.locator('textarea')).toHaveValue('Please keep this message.');
  await expect(form.locator('[name=projectType]')).toHaveValue('');
  expect(await form.evaluate(el=>new FormData(el).getAll('intent'))).toEqual(['CLIENT']);
  await purpose.scrollIntoViewIfNeeded();
  await page.screenshot({path:info.outputPath('purpose.png')});
  await form.evaluate(el=>el.reset());
  await expect(purpose.getByText('Hiring')).toHaveAttribute('aria-pressed','true');
  await expect(form.locator('textarea')).toHaveValue('');
  expect(await purpose.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
  expect(errors).toEqual([]);
});

test('keyboard skip link bypasses site navigation on primary routes',async({page,baseURL},info)=>{
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.origin!==baseURL)return route.abort();
    if(url.pathname.startsWith('/api/'))return route.fulfill({json:{
      settings:{},projects:rows,content:rows,brands:[],testimonials:[]
    }});
    return route.continue();
  });
  for(const path of ['/','/work.html','/services.html','/blog.html']){
    await page.goto(path);
    const skip=page.getByRole('link',{name:'Skip to main content',exact:true});
    await expect(skip,path).toBeAttached();
    await page.keyboard.press('Tab');
    await expect(skip,path).toBeFocused();
    await expect(skip,path).toBeInViewport();
    if(path==='/')await page.screenshot({path:info.outputPath('skip-link.png'),clip:{x:0,y:0,width:page.viewportSize().width,height:120}});
    await page.keyboard.press('Enter');
    await expect(page.locator('main'),path).toBeFocused();
    await page.keyboard.press('Tab');
    await expect.poll(()=>page.evaluate(()=>!!document.activeElement?.closest('main')),{message:path,timeout:2500}).toBe(true);
  }
});

test('contact verification stays optional, retries safely and never reuses tokens',async({page,baseURL})=>{
  const sent=[];
  let enabled=false, scripts=0;
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.hostname==='challenges.cloudflare.com'){
      scripts++;
      return route.fulfill({contentType:'application/javascript',body:`
        let calls=0;
        window.turnstile={render(slot,options){
          if(options.action!=='inquiry'||options.sitekey!=='public-fixture')throw Error('wrong config');
          const frame=document.createElement('div');frame.className='challenge';slot.append(frame);
          calls++;
          if(calls===1)options['error-callback']();
          else options.callback('fixture-'+calls);
          return 'widget';
        },remove(){}};
      `});
    }
    if(url.origin!==baseURL)return route.abort();
    if(url.pathname==='/fixture')return route.fulfill({contentType:'text/html',body:'<form><input value="Draft"><button type="submit">Send</button></form>'});
    if(url.pathname==='/api/public/inquiry-verification')return route.fulfill({json:{siteKey:enabled?'public-fixture':null}});
    if(url.pathname==='/api/public/inquiries'){sent.push(route.request().postDataJSON());return route.fulfill({json:{ok:true}})}
    return route.continue();
  });
  await page.goto('/fixture');
  const send=()=>page.evaluate(async()=>{
    const {sendInquiry}=await import('/inquiry-submit.js?v=1');
    try{return (await sendInquiry(document.querySelector('form'),{message:'Sample message'})).status}
    catch(error){return error.message}
  });
  expect(await send()).toBe(200);
  expect(scripts).toBe(0);
  enabled=true;
  expect(await send()).toContain('not completed');
  expect(sent).toHaveLength(1);
  await expect(page.locator('input')).toHaveValue('Draft');
  expect(await send()).toBe(200);
  expect(await send()).toBe(200);
  expect(sent.map(entry=>entry.turnstileToken)).toEqual([undefined,'fixture-2','fixture-3']);
  expect(scripts).toBe(1);
  await expect(page.locator('.challenge')).toHaveCount(0);
});

test('home and published Studio contact forms submit verified inquiries',async({page,baseURL},info)=>{
  const sent=[];
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.hostname==='challenges.cloudflare.com')return route.fulfill({contentType:'application/javascript',body:`
      window.turnstile={render(slot,options){
        const pass=document.createElement('button');
        pass.type='button';pass.textContent='Verification fixture';
        pass.onclick=()=>options.callback('verified-fixture');
        slot.append(pass);return 'id';
      },remove(){}};
    `});
    if(url.origin!==baseURL)return route.abort();
    if(url.pathname==='/contact-fixture')return route.fulfill({contentType:'text/html',body:'<main id="pageStudioRoot"></main><script src="/page-studio-renderer.js"></script>'});
    if(url.pathname==='/api/public/inquiry-verification')return route.fulfill({json:{siteKey:'public-fixture'}});
    if(url.pathname==='/api/public/inquiries'){sent.push(route.request().postDataJSON());return route.fulfill({status:201,json:{ok:true}})}
    if(url.pathname.startsWith('/api/'))return route.fulfill({json:{settings:{},projects:rows,brands:[],testimonials:[],content:[]}});
    return route.continue();
  });
  for(const [i,path] of ['/', '/contact-fixture'].entries()){
    await page.goto(path);
    if(i)await page.evaluate(()=>window.PageStudioRenderer.render({page:{blocks:[{id:'sample',type:'CONTACT_FORM',enabled:true,data:{title:'Contact'},style:{},responsive:{},children:[]}]}}));
    const form=page.locator(i?'[data-contact-form]':'#inquiryForm');
    await form.locator('[name=name]').fill('Test User');
    await form.locator('[name=email]').fill('fixture@example.test');
    await form.locator('[name=message]').fill('This is a local test message.');
    await form.locator('button[type=submit]').click();
    const pass=form.getByText('Verification fixture');
    await expect(pass).toBeVisible();
    await form.screenshot({path:info.outputPath('contact-'+i+'.png'),animations:'disabled'});
    expect(sent).toHaveLength(i);
    await pass.click();
    await expect(form.locator('[role=status]').last()).toContainText('Thanks');
    expect(sent).toHaveLength(i+1);
    expect(sent[i].turnstileToken).toBe('verified-fixture');
  }
});

test('public evidence and guided quote preserve typed work',async({page,baseURL},info)=>{
  const articles=Array.from({length:6},(_,i)=>({slug:'story-'+i,title:'Article '+i,status:'PUBLISHED'}));
  const failures=[];
  page.on('pageerror',err=>failures.push(err.message));
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.origin!==baseURL)return route.abort();
    if(url.pathname.startsWith('/api/'))return route.fulfill({json:{settings:{},projects:rows,content:articles,brands:[],testimonials:[]}});
    return route.continue();
  });
  await page.goto('/?intent=CLIENT#contact');
  await expect(page.locator('#publishedWriting')).toHaveText('6 journal articles ↗');
  await expect(page.locator('#publishedWork')).toContainText(String(rows.length));
  const helper=page.locator('.brief-helper');
  const message=page.locator('#inquiryForm textarea');
  await message.fill('My existing question');
  await helper.locator('summary').click();
  await helper.locator('select').selectOption('Amazon / E-commerce');
  await expect(helper.locator('p')).toContainText('marketplace');
  await helper.locator('input').first().fill('Five listing images');
  await helper.locator('input').last().fill('Photos ready');
  await helper.locator('button').click();
  await expect(message).toHaveValue(/My existing question\nAmazon.*Five listing images.*Photos ready/);
  await expect(page.locator('#inquiryForm [name=service]')).toHaveValue('Amazon / E-commerce');
  await page.locator('#inquiryForm').evaluate(f=>f.reset());
  await expect(message).toHaveValue('');
  await page.locator('#journal-preview').scrollIntoViewIfNeeded();
  await expect(page.locator('#journalPreviewGrid > [inert]')).toHaveCount(1);
  await page.locator('[data-journal-next]').click();
  await expect(page.locator('[data-journal-count]')).toContainText('02');
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.locator('[data-journal-pause]').click();
  await expect(page.locator('[data-journal-pause]')).toHaveAccessibleName('Resume journal carousel');
  await page.screenshot({path:info.outputPath('journal-check.png')});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
  expect(failures).toEqual([]);
});
