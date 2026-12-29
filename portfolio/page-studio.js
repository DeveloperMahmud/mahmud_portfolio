(()=>{'use strict';
const $=selector=>document.querySelector(selector),$$=selector=>[...document.querySelectorAll(selector)],esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const API='/api/admin/page-studio';let boot=null,current=null,selectedId=null,device='desktop',dirty=false,saving=false,savePromise=null,saveTimer=null,history=[],future=[],frameReady=false,activeManager='',mediaTarget=null,changeVersion=0,styleClipboard=null;
const widgetDefinitions=[
 ['LAYOUT','SECTION','Section','A themed container for nested widgets.'],['LAYOUT','COLUMNS','Columns','Responsive nested columns, up to six.'],['CONTENT','HERO','Hero','Large page introduction and CTA.'],['CONTENT','HEADING','Heading','Semantic H1–H6 title and eyebrow.'],['CONTENT','TEXT','Text','Responsive paragraph or short body copy.'],['CONTENT','RICH_TEXT','Rich text','Readable long-form copy.'],['CONVERSION','BUTTON','Button','Standalone configurable action button.'],['MEDIA','IMAGE','Image','Media Library or external CDN image.'],['MEDIA','GALLERY','Gallery','Multiple images in a responsive grid.'],['MEDIA','VIDEO','Video','Hosted video or approved embed.'],['CONVERSION','CTA','CTA banner','Focused conversion section.'],['CONTENT','STATS','Stats','Metrics and proof points.'],['CONTENT','QUOTE','Quote','Testimonial or statement.'],['EDITORIAL','EDITORIAL_SHOWCASE','Editorial showcase','Large copy with an asymmetric visual card collection.'],['EDITORIAL','COLLECTION_GRID','Collection grid','A conversion-friendly heading and reusable choice cards.'],['EDITORIAL','IMAGE_TEXT_SPLIT','Image + text split','Responsive visual story with a CTA.'],['EDITORIAL','FEATURE_CARDS','Feature cards','Creative multi-card service or benefit grid.'],['DYNAMIC','TESTIMONIAL_CAROUSEL','Testimonial carousel','Auto-moving cards from your CMS testimonials.'],['DYNAMIC','PROJECT_GRID','Project grid','Live published projects.'],['DYNAMIC','JOURNAL_FEED','Journal feed','Live published articles.'],['DYNAMIC','BRAND_GRID','Brand grid','Live brand collection.'],['DYNAMIC','SOCIAL_LINKS','Social links','Site Settings social profiles.'],['DYNAMIC','CV_DOWNLOAD','CV download','Current CMS-managed CV.'],['CONVERSION','CONTACT','Contact','Friendly inquiry prompt.'],['CONTENT','FAQ','FAQ','Questions and answers.'],['LAYOUT','SPACER','Spacer','Controlled vertical space.'],['LAYOUT','DIVIDER','Divider','Configurable visual separator.'],['MOTION','LOTTIE','Lottie','URL, pasted JSON or local JSON file.'],['EMBED','EMBED','Safe embed','Trusted iframe source.']
];
widgetDefinitions.splice(2,0,['LAYOUT','NAVIGATION','Menu set','Choose a named reusable menu from Menu Manager.']);
widgetDefinitions.push(
 ['DYNAMIC','TRUST_STRIP','Trust strip','Live CMS brand logos in a compact credibility rail.'],
 ['CONTENT','OUTCOME_METRICS','Proof cards / outcome metrics','Editable proof points, service outcomes and measurable results.'],
 ['CONTENT','PROCESS_TIMELINE','Process timeline','A numbered path from brief to delivery.'],
 ['MEDIA','BEFORE_AFTER','Before / after','Two-image transformation comparison.'],
 ['DYNAMIC','FILTERABLE_PROJECT_GRID','Filterable projects','Published work with category filters.'],
 ['DYNAMIC','PROJECT_EXPLORER','Project explorer','Framer-style image-led project tabs from published work.'],
 ['DYNAMIC','BENTO_SNAPSHOT','Bento snapshot','Availability, focus, location and contact in a compact responsive grid.'],
 ['CONTENT','CASE_STORY','Case story','Reusable brief, decision and delivery narrative blocks.'],
 ['CONVERSION','SERVICE_PACKAGES','Service packages','Scope options, features and focused CTAs.'],
 ['MEDIA','MEDIA_MOSAIC','Media mosaic','Editorial image collection with captions.'],
 ['CONVERSION','AVAILABILITY_CTA','Availability CTA','Status-led, low-friction inquiry prompt.']
);
const defaults={SECTION:{label:'Section',width:'WIDE'},COLUMNS:{columns:2,gap:'MEDIUM'},HERO:{eyebrow:'NEW PAGE',heading:'Build something clear.',text:'Introduce this page with a focused message.',ctaLabel:'START A CONVERSATION',ctaUrl:'/#contact',image:'',imageAlt:''},HEADING:{eyebrow:'',text:'Section heading',level:2},RICH_TEXT:{text:''},IMAGE:{url:'',alt:'',caption:'',sourceType:'MEDIA_LIBRARY'},GALLERY:{items:[]},VIDEO:{url:'',title:'Video'},CTA:{eyebrow:'READY WHEN YOU ARE',heading:'Have a project in mind?',text:'Send a short note and I will get back to you.',label:'START A CONVERSATION',url:'/#contact'},STATS:{items:[{label:'PROJECTS',value:'12+'},{label:'YEARS',value:'5+'}]},QUOTE:{quote:'Design should make the next action feel obvious.',author:''},EDITORIAL_SHOWCASE:{eyebrow:'CURATED COLLECTION',heading:'A more elevated way to explore.',text:'Pair a focused introduction with visual cards.',primaryLabel:'EXPLORE WORK',primaryUrl:'/work.html',items:[{title:'Commerce systems',meta:'AMAZON / E-COMMERCE',image:'',url:'/work.html'},{title:'Brand direction',meta:'IDENTITY / CAMPAIGN',image:'',url:'/work.html'},{title:'Digital experiences',meta:'WEB / PRODUCT',image:'',url:'/work.html'}]},COLLECTION_GRID:{eyebrow:'EXPLORE BY NEED',heading:'Pick a direction. Build the right outcome.',text:'Use these cards as a clear path into services or collections.',items:[{title:'Amazon growth',text:'A+ Content, storefronts and listing systems.',url:'/work.html'},{title:'Brand systems',text:'Identity, campaigns and launch assets.',url:'/work.html'},{title:'Digital launches',text:'Landing pages and product experiences.',url:'/work.html'},{title:'Motion stories',text:'Product films and social content.',url:'/work.html'}]},TESTIMONIAL_CAROUSEL:{heading:'Client notes',auto:'true',interval:5},PROJECT_GRID:{heading:'Selected work',category:'',limit:6},JOURNAL_FEED:{heading:'Latest journal',limit:3},BRAND_GRID:{heading:'Selected brands'},SOCIAL_LINKS:{heading:'Find me online'},CV_DOWNLOAD:{label:'DOWNLOAD CV'},CONTACT:{heading:'Have a question or project in mind?',text:'Share the essentials. A short message is enough.'},FAQ:{items:[{question:'What can we build together?',answer:''}]},SPACER:{size:64},DIVIDER:{},LOTTIE:{url:'',fallback:'→',label:'Animated icon',trigger:'AUTOPLAY',loop:'true',speed:1,size:96},EMBED:{url:'',title:'Embedded content',height:560}};
Object.assign(defaults,{TEXT:{text:'Add clear, useful copy here.',size:'MEDIUM',maxWidth:760},BUTTON:{label:'LEARN MORE',url:'#',variant:'PRIMARY',size:'MEDIUM',newTab:'false'},IMAGE_TEXT_SPLIT:{eyebrow:'FEATURED STORY',heading:'Pair a strong visual with a clear message.',text:'Use this section for a service, case study or campaign story.',image:'',imageAlt:'',label:'EXPLORE',url:'/work.html',imageSide:'RIGHT'},FEATURE_CARDS:{eyebrow:'WHAT I DO',heading:'Creative systems built for real outcomes.',columns:3,items:[{title:'Strategy',text:'A clear direction before production begins.',url:'#'},{title:'Design',text:'A flexible visual system across every touchpoint.',url:'#'},{title:'Delivery',text:'Production-ready assets and a clean handoff.',url:'#'}]},DIVIDER:{style:'SOLID',width:100},LOTTIE:{...defaults.LOTTIE,animationData:null},CTA:{...defaults.CTA,variant:'PRIMARY',size:'MEDIUM',newTab:'false'}});
defaults.TEXT.text='';
Object.assign(defaults,{TRUST_STRIP:{heading:'Selected clients and collaborators',mode:'MARQUEE',speed:28,grayscale:'true'},OUTCOME_METRICS:{eyebrow:'OUTCOMES',heading:'Useful proof, clearly presented.',items:[{value:'12+',label:'PROJECT SYSTEMS',detail:'Replace with a verified metric.'},{value:'4',label:'FOCUSED DISCIPLINES',detail:'Commerce, brand, web and motion.'},{value:'1',label:'CLEAR PROCESS',detail:'One connected creative system.'}]},PROCESS_TIMELINE:{eyebrow:'PROCESS',heading:'A focused path from idea to delivery.',items:[{number:'01',title:'Align',text:'Clarify the goal, audience and useful outcome.'},{number:'02',title:'Create',text:'Build and review the strongest direction.'},{number:'03',title:'Deliver',text:'Prepare a clear, production-ready handoff.'}]},BEFORE_AFTER:{beforeImage:'',beforeAlt:'Before state',beforeLabel:'BEFORE',afterImage:'',afterAlt:'After state',afterLabel:'AFTER',heading:'See the transformation',start:50},FILTERABLE_PROJECT_GRID:{heading:'Explore selected work',limit:12},PROJECT_EXPLORER:{eyebrow:'SELECTED WORK',heading:'Explore the work.',limit:5,auto:'false',interval:6},BENTO_SNAPSHOT:{eyebrow:'AT A GLANCE',heading:'Creative direction with practical delivery.',availability:'AVAILABLE FOR SELECT PROJECTS',location:'DHAKA / REMOTE',emailLabel:'START A CONVERSATION',items:[{label:'FOCUS',value:'AMAZON / BRAND / WEB'},{label:'WORKFLOW',value:'STRATEGY TO HANDOFF'},{label:'OUTPUT',value:'REUSABLE SYSTEMS'}]},CASE_STORY:{eyebrow:'CASE STORY',heading:'The thinking behind the work.',items:[{number:'01',title:'Brief',text:'Define the audience, constraint and useful outcome.'},{number:'02',title:'Decision',text:'Explain the creative choice that shaped the system.'},{number:'03',title:'Delivery',text:'Show what was handed over and how it can grow.'}]},SERVICE_PACKAGES:{eyebrow:'WAYS TO WORK TOGETHER',heading:'Choose the right starting point.',items:[{title:'Focused project',text:'A defined outcome with a clear scope.',features:'Direction\nDesign\nProduction handoff',ctaLabel:'ASK ABOUT THIS',url:'/#contact'},{title:'Creative system',text:'A connected set of reusable assets.',features:'Audit\nCore system\nTemplates',ctaLabel:'START A CONVERSATION',url:'/#contact'}]},MEDIA_MOSAIC:{eyebrow:'VISUAL STORY',heading:'A flexible editorial gallery.',items:[]},AVAILABILITY_CTA:{status:'AVAILABLE FOR SELECT PROJECTS',heading:'Have a question or early idea?',text:'A short note is enough to begin.',label:'START A CONVERSATION',url:'/#contact'}});
const fieldSpecs={
 SECTION:[['label','Label','text'],['width','Content width','select',['NARROW','WIDE','FULL']]],COLUMNS:[['columns','Columns','select',['1','2','3','4','5','6']],['gap','Gap','select',['NONE','SMALL','MEDIUM','LARGE']]],HERO:[['eyebrow','Eyebrow','text'],['heading','Heading','textarea'],['text','Description','textarea'],['ctaLabel','CTA label','text'],['ctaUrl','CTA URL','text'],['image','Image / CDN URL','url'],['imageAlt','Image alt text','text']],HEADING:[['eyebrow','Eyebrow','text'],['text','Heading','textarea'],['level','Heading level','select',['1','2','3','4','5','6']]],TEXT:[['text','Paragraph text','textarea'],['size','Text size','select',['SMALL','MEDIUM','LARGE']],['maxWidth','Maximum width (px)','number']],RICH_TEXT:[['text','Copy','textarea']],BUTTON:[['label','Button label','text'],['url','Button URL','text'],['variant','Style','select',['PRIMARY','OUTLINE','GHOST']],['size','Size','select',['SMALL','MEDIUM','LARGE']],['newTab','Open in new tab','select',['false','true']]],IMAGE:[['sourceType','Source','select',['MEDIA_LIBRARY','EXTERNAL']],['url','Image / CDN URL','url'],['alt','Alt text','text'],['caption','Caption','text']],GALLERY:[['items','Gallery items','json']],VIDEO:[['url','Video URL','url'],['title','Accessible title','text']],CTA:[['eyebrow','Eyebrow','text'],['heading','Heading','textarea'],['text','Description','textarea'],['label','Button label','text'],['url','Button URL','text'],['variant','Button style','select',['PRIMARY','OUTLINE','GHOST']],['size','Button size','select',['SMALL','MEDIUM','LARGE']],['newTab','Open in new tab','select',['false','true']]],STATS:[['items','Stats','json']],QUOTE:[['quote','Quote','textarea'],['author','Attribution','text']],EDITORIAL_SHOWCASE:[['eyebrow','Eyebrow','text'],['heading','Heading','textarea'],['text','Description','textarea'],['primaryLabel','Button label','text'],['primaryUrl','Button URL','text'],['items','Editorial cards','json']],COLLECTION_GRID:[['eyebrow','Eyebrow','text'],['heading','Heading','textarea'],['text','Description','textarea'],['items','Collection cards','json']],IMAGE_TEXT_SPLIT:[['eyebrow','Eyebrow','text'],['heading','Heading','textarea'],['text','Description','textarea'],['image','Image / CDN URL','url'],['imageAlt','Image alt text','text'],['label','Button label','text'],['url','Button URL','text'],['imageSide','Image side','select',['LEFT','RIGHT']]],FEATURE_CARDS:[['eyebrow','Eyebrow','text'],['heading','Heading','textarea'],['columns','Columns','select',['2','3','4']],['items','Cards','json']],TESTIMONIAL_CAROUSEL:[['heading','Heading','text'],['auto','Auto move','select',['true','false']],['interval','Interval (seconds)','number']],PROJECT_GRID:[['heading','Heading','text'],['category','Project category','text'],['limit','Maximum projects','number']],JOURNAL_FEED:[['heading','Heading','text'],['limit','Maximum articles','number']],BRAND_GRID:[['heading','Heading','text']],SOCIAL_LINKS:[['heading','Heading','text']],CV_DOWNLOAD:[['label','Button label','text']],CONTACT:[['heading','Heading','textarea'],['text','Description','textarea']],FAQ:[['items','Questions and answers','json']],SPACER:[['size','Height (px)','number']],DIVIDER:[['style','Line style','select',['SOLID','DASHED','DOTTED']],['width','Width (%)','number']],LOTTIE:[['url','Lottie JSON URL (optional)','url'],['animationData','Paste Lottie JSON','lottie'],['fallback','Fallback icon','text'],['label','Accessible label','text'],['trigger','Playback','select',['AUTOPLAY','HOVER','CLICK']],['loop','Loop','select',['true','false']],['speed','Speed','number'],['size','Size (px)','number']],EMBED:[['url','Trusted HTTPS URL','url'],['title','Accessible title','text'],['height','Height (px)','number']]
};
defaults.NAVIGATION={menuSetId:'',source:'GLOBAL',appearance:'GLASS_CAPSULE',alignment:'CENTER',showLogo:true,showCta:true,sticky:true,dropdownHover:true};
fieldSpecs.NAVIGATION=[
 ['appearance','Appearance','select',['GLASS_CAPSULE','MINIMAL','SOLID','FLOATING','CENTERED','SIDEBAR','OVERLAY']],
 ['alignment','Alignment','select',['LEFT','CENTER','RIGHT']],
 ['showLogo','Show logo','select',['true','false']],
 ['showCta','Show CTA items','select',['true','false']],
 ['sticky','Sticky navigation','select',['true','false']],
 ['dropdownHover','Open dropdowns on hover','select',['true','false']]
];
widgetDefinitions.push(
 ['EMBED','WEBSITE_EMBED','Website embed','Any HTTPS site added to Trusted Embed Sources.'],
 ['ADVANCED','CUSTOM_CODE','HTML / CSS / JS','Isolated custom code with network access disabled.']
);
defaults.WEBSITE_EMBED={url:'',title:'External website',height:640,fallbackLabel:'OPEN WEBSITE'};
defaults.CUSTOM_CODE={html:'<div class="custom-card"><h2>Custom block</h2><p>Add isolated HTML, CSS and JavaScript.</p></div>',css:'.custom-card { padding: 32px; background: #101310; color: #f6f7f2; border: 1px solid #30352f; }',js:'',height:320};
fieldSpecs.WEBSITE_EMBED=[['url','Trusted website URL','url'],['title','Accessible title','text'],['height','Height (px)','number'],['fallbackLabel','Fallback link label','text']];
fieldSpecs.CUSTOM_CODE=[['html','HTML','textarea'],['css','Scoped CSS','textarea'],['js','Sandboxed JavaScript','textarea'],['height','Frame height (px)','number']];
Object.assign(fieldSpecs,{TRUST_STRIP:[['heading','Heading','text'],['mode','Display mode','select',['STATIC','MARQUEE']],['speed','Marquee duration (seconds)','number'],['grayscale','Grayscale logos','select',['true','false']]],OUTCOME_METRICS:[['eyebrow','Eyebrow','text'],['heading','Heading','textarea'],['items','Metrics','json']],PROCESS_TIMELINE:[['eyebrow','Eyebrow','text'],['heading','Heading','textarea'],['items','Steps','json']],BEFORE_AFTER:[['heading','Heading','textarea'],['beforeImage','Before image / CDN URL','url'],['beforeAlt','Before image alt text','text'],['beforeLabel','Before label','text'],['afterImage','After image / CDN URL','url'],['afterAlt','After image alt text','text'],['afterLabel','After label','text'],['start','Initial divider position (%)','number']],FILTERABLE_PROJECT_GRID:[['heading','Heading','text'],['limit','Maximum projects','number']],PROJECT_EXPLORER:[['eyebrow','Eyebrow','text'],['heading','Heading','textarea'],['limit','Maximum projects','number'],['auto','Auto advance','select',['true','false']],['interval','Interval (seconds)','number']],BENTO_SNAPSHOT:[['eyebrow','Eyebrow','text'],['heading','Heading','textarea'],['availability','Availability','text'],['location','Location / timezone','text'],['emailLabel','Contact label','text'],['items','Snapshot cards','json']],CASE_STORY:[['eyebrow','Eyebrow','text'],['heading','Heading','textarea'],['items','Story blocks','json']],SERVICE_PACKAGES:[['eyebrow','Eyebrow','text'],['heading','Heading','textarea'],['items','Packages','json']],MEDIA_MOSAIC:[['eyebrow','Eyebrow','text'],['heading','Heading','textarea'],['items','Images','json']],AVAILABILITY_CTA:[['status','Availability status','text'],['heading','Heading','textarea'],['text','Description','textarea'],['label','Button label','text'],['url','Button URL','text']]});
widgetDefinitions.push(['DYNAMIC','CREATIVE_TOOL_CATALOG','Creative Tool catalog','Published Creative Lab tools resolved from canonical snapshots.'],['DYNAMIC','CREATIVE_TOOL_CARD','Creative Tool card','One canonical published Creative Tool reference.'],['CONVERSION','CREATIVE_TOOL_CTA','Creative Tool CTA','Published Creative Tool action without duplicated copy.']);
Object.assign(defaults,{CREATIVE_TOOL_CATALOG:{canonicalIds:[],kind:'ALL',productStatus:'ALL',category:'',limit:6,layout:'GRID',showStatus:true},CREATIVE_TOOL_CARD:{canonicalId:'F01',layout:'CARD',showDescription:true,showStatus:true},CREATIVE_TOOL_CTA:{canonicalId:'F01',action:'PRIMARY',layout:'PANEL',showStatus:true}});
Object.assign(fieldSpecs,{CREATIVE_TOOL_CATALOG:[['canonicalIds','Canonical tool IDs (optional)','toolIds'],['kind','Tool kind','select',['ALL','FLAGSHIP','MINI']],['productStatus','Product status','select',['ALL','PLANNED','PREVIEW','BETA','LIVE']],['category','Exact category (optional)','text'],['limit','Maximum tools','number'],['layout','Layout','select',['GRID','COMPACT']],['showStatus','Show status','select',['true','false']]],CREATIVE_TOOL_CARD:[['canonicalId','Published Creative Tool','creativeTool'],['layout','Layout','select',['CARD','COMPACT','FEATURED']],['showDescription','Show description','select',['true','false']],['showStatus','Show status','select',['true','false']]],CREATIVE_TOOL_CTA:[['canonicalId','Published Creative Tool','creativeTool'],['action','Action','select',['PRIMARY','SECONDARY','DETAILS']],['layout','Layout','select',['INLINE','PANEL']],['showStatus','Show status','select',['true','false']]]});
function toast(message,error=false){const node=$('#studioToast');node.textContent=message;node.className=`studio-toast show${error?' error':''}`;clearTimeout(node._timer);node._timer=setTimeout(()=>node.className='studio-toast',3200)}
async function api(path,options={}){const response=await fetch(API+path,{credentials:'include',cache:'no-store',headers:{'Content-Type':'application/json',...(options.headers||{})},...options});const data=response.status===204?{}:await response.json().catch(()=>({}));if(response.status===401){location.href='/admin.html';throw new Error('Authentication required.')}if(!response.ok){const message=typeof data.error==='string'?data.error:(data.error?JSON.stringify(data.error):'Request failed'),issues=Array.isArray(data.issues)?data.issues.map(issue=>`${issue.severity||'CHECK'}: ${issue.message}`).join('\n'):'';const error=new Error(issues?`${message}\n${issues}`:message);error.code=data.code;throw error}return data}
const canEditContent=()=>boot?.permissions?.editContent!==false;
const canManageGlobalControls=()=>boot?.permissions?.manageGlobalControls===true;
function applyPermissions(){const editable=canEditContent(),globalAllowed=canManageGlobalControls();document.body.classList.toggle('studio-read-only',!editable);$$('[data-manager="navigation"],[data-manager="taxonomy"],[data-manager="embeds"],[data-manager="settings"]').forEach(button=>button.hidden=!globalAllowed);const save=$('#saveReusable'),update=$('#updateGlobal');if(save)save.hidden=!globalAllowed||!editable;if(update)update.hidden=!globalAllowed||!editable;['#studioSave','#studioPublish','#studioUnpublish','#studioUndo','#studioRedo','#newPage','#emptyNewPage','#createPage'].forEach(selector=>{const node=$(selector);if(node)node.disabled=!editable});$$('#widgetLibrary .widget-card').forEach(button=>{button.disabled=!editable;button.draggable=false});$$('#templateList [data-template-id],#reusableList [data-reusable-id]').forEach(item=>{item.setAttribute('aria-disabled',String(!editable));item.style.pointerEvents=editable?'':'none'});$$('#inspectorForm input,#inspectorForm select,#inspectorForm textarea,#inspectorForm button').forEach(control=>control.disabled=!editable);$$('#managerPanel input,#managerPanel select,#managerPanel textarea,#managerPanel button').forEach(control=>control.disabled=!editable);if(!editable)$('#studioSaveState').textContent='READ ONLY'}
const clone=value=>JSON.parse(JSON.stringify(value));
function syncWidgetRegistry(){const references=boot?.dynamic?.creativeTools?.references;if(Array.isArray(references))references.forEach(tool=>{if(!tool.canonicalId&&tool.toolId)tool.canonicalId=tool.toolId});if(!Array.isArray(boot?.widgetRegistry)||!boot.widgetRegistry.length)return;widgetDefinitions.splice(0,widgetDefinitions.length,...boot.widgetRegistry.map(item=>[item.group,item.type,item.label,item.description]))}
function baseStyle(){return {theme:'DEFAULT',align:'LEFT',padding:'MEDIUM',marginTop:0,marginBottom:0,paddingX:0,paddingY:0,borderWidth:0,borderRadius:0,borderColor:'',backgroundColor:'',textColor:'',customClass:'',customCss:''}}
function columnSlot(index){return {id:crypto.randomUUID(),type:'SECTION',widgetVersion:1,enabled:true,data:{label:`Column ${index+1}`,width:'WIDE',columnSlot:true},style:baseStyle(),responsive:{hideDesktop:false,hideTablet:false,hideMobile:false},motion:{enabled:false},children:[]}}
function fixedSlots(block){return (block.children||[]).filter(child=>child.type==='SECTION'&&child.data?.columnSlot===true)}
function ensureFixedSlots(block,count=Number(block?.data?.columns)||2){if(!block||block.type!=='COLUMNS')return;const columns=Math.max(1,Math.min(6,Number(count)||2)),slots=fixedSlots(block);if(slots.length===columns)return;const loose=[...(block.children||[]).filter(child=>!slots.includes(child)),...slots.slice(columns).flatMap(slot=>slot.children||[])],next=slots.slice(0,columns);while(next.length<columns)next.push(columnSlot(next.length));loose.forEach((child,index)=>next[index%next.length].children.push(child));block.children=next}
function newBlock(type){const version=Number(boot?.widgetRegistry?.find(item=>item.type===type)?.version)||1,block={id:crypto.randomUUID(),type,widgetVersion:version,enabled:true,data:clone(defaults[type]||{}),style:{...baseStyle(),...boot?.config?.widgetDefaults},responsive:{hideDesktop:false,hideTablet:false,hideMobile:false},motion:{enabled:false},children:[]};if(type==='COLUMNS')ensureFixedSlots(block,block.data.columns);return block}
function walk(blocks,callback,parent=null){for(let i=0;i<blocks.length;i++){const result=callback(blocks[i],blocks,i,parent);if(result!==undefined)return result;const nested=walk(blocks[i].children||[],callback,blocks[i]);if(nested!==undefined)return nested}}
const findBlock=id=>current?walk(current.blocks||[],block=>block.id===id?block:undefined):null;
function locate(id){return walk(current.blocks||[],(block,list,index,parent)=>block.id===id?{block,list,index,parent}:undefined)}
function remember(){if(!current)return;history.push(clone(current));if(history.length>60)history.shift();future=[];updateHistoryButtons()}
function updateHistoryButtons(){$('#studioUndo').disabled=!history.length;$('#studioRedo').disabled=!future.length}
function changed(render=true,inspector=false){dirty=true;changeVersion++;$('#studioSaveState').textContent='UNSAVED CHANGES';clearTimeout(saveTimer);saveTimer=setTimeout(()=>savePage(true),3000);if(render)renderCanvas();if(inspector)renderInspector()}
function targetList(parentId='root'){if(parentId==='root')return current.blocks;const parent=findBlock(parentId);return parent&&['SECTION','COLUMNS'].includes(parent.type)?parent.children:null}
function hasDescendant(block,id){return (block.children||[]).some(child=>child.id===id||hasDescendant(child,id))}
function insertBlock(block,parentId='root',index){if(!hasRoom(block,parentId))return;const list=targetList(parentId);if(!list)return toast('Drop widgets inside a Section or Columns container.',true);remember();const target=Number.isFinite(index)?Math.max(0,Math.min(list.length,index)):list.length;list.splice(target,0,block);selectedId=block.id;changed(true,true)}
function moveBlock(id,parentId,index){const found=locate(id),parent=parentId==='root'?null:findBlock(parentId);if(!found)return;if(found.block.style?.locked)return toast('Unlock this widget before moving it.',true);if(parent&&(parent.id===id||hasDescendant(found.block,parent.id)))return toast('A container cannot be moved inside itself.',true);const list=targetList(parentId);if(!list)return toast('Drop widgets inside a Section or Columns container.',true);remember();found.list.splice(found.index,1);let target=Math.max(0,Math.min(list.length,index));if(found.list===list&&found.index<target)target--;list.splice(target,0,found.block);changed()}
function removeBlock(id){const found=locate(id);if(!found)return;if(found.block.style?.locked)return toast('Unlock this widget before removing it.',true);remember();found.list.splice(found.index,1);selectedId=null;changed(true,true)}
// Local to this editor tab. Copies never keep live global references.
let copiedWidget=null;
function independentCopy(block){
  return {...clone(block),id:crypto.randomUUID(),children:(block.children||[]).map(independentCopy),globalBlockId:null,globalVersion:null};
}
function copyWidget(){
  if(!canEditContent()||!selectedId)return;
  flushInspectorDraft();
  const block=findBlock(selectedId);
  if(!block)return;
  copiedWidget=clone(block);
  showQuickTools();
  toast('Widget copied. Select another page or position, then paste.');
}
function pasteWidget(){
  if(!copiedWidget||!canEditContent()||!current)return;
  flushInspectorDraft();
  const selection=selectedId&&locate(selectedId),position=$('#widgetPlacement').value;
  const inside=position==='auto'&&['SECTION','COLUMNS'].includes(selection?.block.type);
  const relative=selection&&['before','after'].includes(position);
  const parent=inside?selectedId:relative?selection.parent?.id||'root':'root';
  const index=relative?selection.index+Number(position==='after'):undefined;
  const copy=independentCopy(copiedWidget);
  insertBlock(copy,parent,index);
  if(selectedId===copy.id)focusCanvasBlock();
}
function hasRoom(block,parentId){
  let count=0,depth=0;
  walk(current.blocks,()=>{count++});
  walk([block],()=>{count++});
  const height=node=>1+Math.max(0,...(node.children||[]).map(height));
  for(let id=parentId;id&&id!=='root';id=locate(id)?.parent?.id){
    if(findBlock(id)?.style?.locked){toast('Unlock the container before inserting widgets.',true);return false}
    depth++;
  }
  if(depth+height(block)>5||count>Math.min(180,boot.config.maxBlocks||120)||(parentId==='root'&&current.blocks.length>=120)){
    toast('This would exceed the widget count or five-level nesting limit.',true);return false;
  }
  return true;
}
function showQuickTools(){
  const tools=$('#studioQuickTools'),block=findBlock(selectedId);
  tools.hidden=!current||!canEditContent()||(!block&&!copiedWidget);
  if(tools.hidden)return;
  tools.innerHTML=`<div>${block?'<button type="button" data-copy>Copy</button>':''}${copiedWidget?'<button type="button" data-paste>Paste</button>':''}${block?'<button type="button" data-duplicate>Duplicate</button>':''}</div><small></small>`;
  tools.querySelector('[data-copy]')?.addEventListener('click',copyWidget);
  tools.querySelector('[data-paste]')?.addEventListener('click',pasteWidget);
  tools.querySelector('[data-duplicate]')?.addEventListener('click',()=>duplicateBlock(selectedId));
  tools.querySelector('small').textContent=copiedWidget?'Copied · '+copiedWidget.type.replaceAll('_',' ')+' · Paste a detached copy in this tab.':'Select a widget, then click its heading or paragraph again to edit in place.';
}
function editingShortcut(event){
  if(!canEditContent()||!current||event.defaultPrevented||event.altKey||!(event.ctrlKey||event.metaKey))return;
  if(event.key.toLowerCase()==='s'&&!event.shiftKey&&!document.querySelector('dialog[open]')){
    event.preventDefault();$('#studioSave').click();return;
  }
  if(event.target.closest?.('input,textarea,select,[contenteditable],dialog')||document.querySelector('dialog[open]')||event.view?.getSelection()?.toString())return;
  const key=event.key.toLowerCase();
  if(key==='z'||(key==='y'&&!event.shiftKey)){
    event.preventDefault();$(event.shiftKey||key==='y'?'#studioRedo':'#studioUndo').click();return;
  }
  if(event.shiftKey)return;
  if(key==='d'&&selectedId){event.preventDefault();duplicateBlock(selectedId);return}
  if(key==='c'&&selectedId){event.preventDefault();copyWidget()}
  if(key==='v'&&copiedWidget){event.preventDefault();pasteWidget()}
}
function enableCanvasEditing(doc){
  if(!doc||doc.documentElement.hasAttribute('data-quick-edit'))return;
  doc.documentElement.dataset.quickEdit='true';
  doc.addEventListener('pointerover',event=>{
    const el=event.target.closest('h1,h2,h3,h4,h5,h6,p,blockquote,figcaption,.ps-kicker');
    if(!el||!selectedId||el.closest('[data-block-id]')?.dataset.blockId!==selectedId||el.closest('a,button,form')||el.querySelector(':not(br)')||!canEditContent())return;
    const block=findBlock(selectedId);
    if(!block||block.globalBlockId||block.style?.locked||el.isContentEditable||el.hasAttribute('title'))return;
    const fields=[...$('#inspectorForm').querySelectorAll('input[data-block-data],textarea[data-block-data]')];
    if(fields.filter(input=>quickText(input,el)).length!==1)return;
    const cursor=el.style.cursor;
    el.title='Click to edit text · Escape to cancel';el.style.cursor='text';
    el.addEventListener('pointerleave',()=>{el.removeAttribute('title');el.style.cursor=cursor},{once:true});
  });
  function quickText(input,el){
    return ['heading','title','text','description','eyebrow','quote','caption','subtitle','body','intro','summary','label','subheading'].includes(input.dataset.blockData)&&input.value&&input.value.trim()===el.innerText.trim();
  }
  doc.addEventListener('keydown',editingShortcut);
  doc.addEventListener('click',event=>{
    if(!current||!canEditContent())return;
    const el=event.target.closest('h1,h2,h3,h4,h5,h6,p,blockquote,figcaption,.ps-kicker');
    const wrapper=el?.closest('[data-block-id]');
    if(!wrapper||wrapper.dataset.blockId!==selectedId||el.closest('a,button,form')||el.querySelector(':not(br)'))return;
    const block=findBlock(selectedId);
    if(!block||block.globalBlockId||block.style?.locked)return;
    const fields=Array.from($('#inspectorForm').querySelectorAll('input[data-block-data],textarea[data-block-data]'));
    const matches=fields.filter(input=>quickText(input,el));
    if(matches.length!==1)return;
    const field=matches[0];
    event.preventDefault();event.stopImmediatePropagation();
    if(el.isContentEditable)return;
    const key=field.dataset.blockData,original=field.value,id=block.id,pageId=current.id;
    let previous=original;
    const oldStyle=el.getAttribute('style'),draggable=wrapper.draggable;
    el.contentEditable='plaintext-only';el.setAttribute('role','textbox');el.setAttribute('aria-label','Edit '+key);
    el.style.outline='2px solid #baff39';el.style.outlineOffset='4px';el.style.cursor='text';
    wrapper.draggable=false;
    function sync(value){
      const live=findBlock(id);
      if(!live||pageId!==current.id||value===previous)return;
      if(previous===original)remember();
      previous=value;live.data[key]=value;field.value=value;changed(false);
    }
    el.oninput=()=>sync(field.tagName==='INPUT'?el.innerText.replace(/[\r\n]+/g,' '):el.innerText);
    el.onkeydown=e=>{
      if(e.isComposing)return;
      if(e.key==='Escape'){e.preventDefault();sync(original);el.textContent=original;el.blur()}
      if(e.key==='Enter'&&(!e.shiftKey||field.tagName==='INPUT')){e.preventDefault();el.blur()}
    };
    el.addEventListener('blur',()=>{el.removeAttribute('contenteditable');el.removeAttribute('role');el.removeAttribute('aria-label');el.style.cssText=oldStyle||'';wrapper.draggable=draggable;el.oninput=el.onkeydown=null},{once:true});
    el.focus();doc.defaultView.getSelection().selectAllChildren(el);
  },true);
}
document.addEventListener('keydown',editingShortcut);
window.addEventListener('beforeunload',event=>{if(dirty&&canEditContent()){event.preventDefault();event.returnValue=''}});
function saveFeedback(text){
  const node=$('#studioSaveState');
  node.title=text;
  $('#studioSaveRetry').hidden=text!=='Save failed. Retry or copy your changes before leaving.';
}
$('#studioSaveRetry').onclick=()=>savePage(false);

function duplicateBlock(id){const found=locate(id);if(!found||!canEditContent())return;flushInspectorDraft();insertBlock(independentCopy(found.block),found.parent?.id||'root',found.index+1)}
function moveSelected(delta){const found=locate(selectedId);if(!found)return;if(found.block.style?.locked)return toast('Unlock this widget before moving it.',true);const next=found.index+delta;if(next<0||next>=found.list.length)return;remember();[found.list[found.index],found.list[next]]=[found.list[next],found.list[found.index]];changed()}
function currentNavigation(){return boot.navigationPresets.find(item=>item.id===current?.navbarPresetId)||boot.navigationPresets.find(item=>item.isGlobal)||null}
function renderCanvas(){if(!current||!frameReady)return;$('#canvasEmpty').classList.add('hidden');$('#canvasViewport').classList.remove('hidden');$('#studioCanvas').contentWindow.postMessage({type:'PAGE_STUDIO_RENDER',payload:{page:current,dynamic:boot.dynamic,trustedOrigins:boot.embedSources.filter(x=>x.enabled&&x.allowIframe).map(x=>x.origin),navigationPreset:currentNavigation(),selectedId,editor:true,device}},location.origin)}
// Pins are local preferences, never part of a page draft.
const pinKey='mh.studio.widget-pins.v1';
const pinned=new Set();
try{
  const saved=JSON.parse(localStorage.getItem(pinKey)||'[]');
  if(Array.isArray(saved))saved.filter(type=>typeof type==='string').forEach(type=>pinned.add(type));
}catch{/* Storage can be blocked in private browsing. */}
const widgetAliases={
  NAVIGATION:'navbar header menu',HERO:'banner introduction',IMAGE:'photo picture',GALLERY:'photos pictures',
  BEFORE_AFTER:'compare slider',VIDEO:'movie clip',TESTIMONIAL_CAROUSEL:'reviews slider',
  SKILLS_TOOLS:'software expertise core capabilities',JOURNAL_FEED:'blog posts articles carousel slider',PROJECT_GRID:'portfolio work',FILTERABLE_PROJECT_GRID:'portfolio work',
  PROJECT_EXPLORER:'portfolio work stacked slider cards',FAQ:'accordion answers',CV_DOWNLOAD:'resume',CONTACT:'inquiry quote',
  BUTTON:'link cta',BRAND_GRID:'logos clients',TRUST_STRIP:'logos clients',CUSTOM_CODE:'html css javascript',
  SERVICE_PACKAGES:'pricing plans',LOTTIE:'animation',COLUMNS:'layout grid',EMBED:'iframe',WEBSITE_EMBED:'iframe'
};
const widgetIcons={
  LAYOUT:'M3 4h18v16H3z M3 9h18 M10 9v11',
  CONTENT:'M4 5h16M4 10h12M4 15h16M4 20h9',
  MEDIA:'M3 3h18v18H3z M3 17l6-6 5 5 3-3 4 4 M16 7h1v1h-1z',
  EDITORIAL:'M3 4h8v16H3z M15 5h6m-6 5h6m-6 5h6m-6 5h4',
  CONVERSION:'M4 20L20 4 M6 4h14v14',
  DYNAMIC:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  MOTION:'M6 3l14 9-14 9z',EMBED:'M8 6l-6 6 6 6 M16 6l6 6-6 6 M14 3l-4 18'
};
const terms=value=>value.toLowerCase().replace(/[_+\s/-]+/g,' ').trim();
let catalog=[],catalogSource=null;
// Kits stay ordinary blocks so undo, drafts and the inspector share the same data.
const kits=[
  ['Home essentials','Introduce the site, showcase projects and invite a brief.',[
    ['HERO',{eyebrow:'PORTFOLIO',heading:'Design for brands and digital products.',text:'Explore selected projects and the process behind them.',ctaLabel:'View work',ctaUrl:'/work.html'}],
    ['TRUST_STRIP'],['PROJECT_EXPLORER',{layout:'STACKED',auto:'true'}],['CONTACT']]],
  ['Portfolio archive','Lead with a featured project, then browse by category.',[
    ['PROJECT_EXPLORER',{layout:'STACKED',heading:'Featured projects',limit:4}],['FILTERABLE_PROJECT_GRID',{heading:'Browse by discipline'}]]],
  ['Services & process','Show your offer, explain the steps and collect a quote request.',[
    ['FEATURE_CARDS',{heading:'How I can help',items:[['E-commerce','Product images and A+ content.'],['Brand identity','Logos, typography and visual systems.'],['Digital design','Interfaces and landing pages.']].map(([title,text])=>({title,text,url:'/services.html'}))}],
    ['PROCESS_TIMELINE'],['CONTACT',{heading:'Request a quote',text:'Tell me about the scope, timing and deliverables.'}]]],
  ['Profile & capabilities','Pair a portrait with the skills and software in your CMS.',[
    ['IMAGE_TEXT_SPLIT',{eyebrow:'ABOUT',heading:'Behind the work',text:'Introduce your design practice and approach here.',label:'View projects'}],
    ['SKILLS_TOOLS'],['CV_DOWNLOAD']]],
  ['Case study','Tell the story of a redesign and show what changed.',[
    ['CASE_STORY'],['BEFORE_AFTER'],['MEDIA_MOSAIC']]],
  ['Client trust','Combine brand logos, a visual introduction and client feedback.',[
    ['TRUST_STRIP'],['IMAGE_TEXT_SPLIT',{eyebrow:'WHY WORK WITH ME',heading:'From brief to handoff',text:'Explain how you involve clients at each decision.',label:'View work',imageSide:'LEFT'}],['TESTIMONIAL_CAROUSEL']]],
  ['Journal highlights','Add a scrollable selection of recent posts and an archive link.',[
    ['JOURNAL_FEED',{layout:'CAROUSEL',limit:6,auto:'true'}],['BUTTON',{label:'All articles',url:'/blog.html'}]]],
  ['Creative Lab','Show the public tool catalog and a link to the lab.',[
    ['CREATIVE_TOOL_CATALOG'],['CREATIVE_TOOL_CTA']]],
  ['Contact & FAQ','Answer common questions and invite an inquiry.',[
    ['FAQ'],['CONTACT'],['SOCIAL_LINKS']]]
];
function showKits(){
  const dialog=$('#kitDialog'),grid=$('#kitGrid'),allowed=canEditContent()&&current;
  $('#kitTarget').textContent=allowed?'Adds editable blocks to the end of this draft. Existing content stays in place. Undo removes the whole kit.':current?'View only. Editing is disabled.':'Create or select a page to add a kit.';
  grid.replaceChildren();
  kits.forEach(([name,description,blocks],index)=>{
    const button=document.createElement('button');
    button.type='button';
    button.dataset.kit=index;
    button.disabled=!allowed||blocks.some(([type])=>!widgetDefinitions.some(entry=>entry[1]===type));
    button.innerHTML=`<span class="kit-meta">${String(index+1).padStart(2,'0')} / ${blocks.length} BLOCKS</span><strong>${esc(name)}</strong><span>${esc(description)}</span><span class="kit-parts">${blocks.map(([type])=>'<span>'+esc(widgetDefinitions.find(entry=>entry[1]===type)?.[2]||type)+'</span>').join('')}</span>`;
    button.onclick=()=>{
      if(!current||!canEditContent())return;
      let count=0;
      walk(current.blocks,()=>{count++});
      if(count+blocks.length>boot.config.maxBlocks)return $('#kitTarget').textContent='Not enough space in this draft. Choose fewer blocks or remove unused ones.';
      flushInspectorDraft();
      const additions=blocks.map(([type,data])=>{
        const block=newBlock(type);
        Object.assign(block.data,clone(data||{}));
        return block;
      });
      remember();
      current.blocks.push(...additions);
      selectedId=additions[0].id;
      dialog.close();
      changed(true,true);
      $('#widgetFeedback').textContent=name+' added · '+blocks.length+' blocks';
      if(matchMedia('(max-width:820px)').matches)$('#inspectorForm').scrollIntoView({block:'start'});
    };
    grid.append(button);
  });
  dialog.showModal();
  dialog.scrollTop=0;
}
$('#openKits').addEventListener('click',showKits);
widgetDefinitions.push(['DYNAMIC','SKILLS_TOOLS','Skills & tools','Show core skills, software or both from the public CMS library.']);
defaults.SKILLS_TOOLS={mode:'BOTH',eyebrow:'SKILLS & TOOLS',heading:'The craft behind the work.',text:'',limit:12,columns:3,featuredOnly:false,showDescription:true,showLevel:true};
fieldSpecs.SKILLS_TOOLS=[
  ['mode','Collection','select',['BOTH','CORE','TOOLS']],['eyebrow','Eyebrow','text'],['heading','Heading','text'],['text','Introduction','textarea'],
  ['limit','Maximum items (1–40)','number'],['columns','Desktop columns (2–4)','number'],
  ['featuredOnly','Featured only','select',['true','false']],['showLevel','Show level','select',['true','false']],['showDescription','Show description','select',['true','false']]
];
defaults.PROJECT_EXPLORER.layout='TABS';
defaults.JOURNAL_FEED.layout='GRID';
defaults.JOURNAL_FEED.auto='false';
defaults.JOURNAL_FEED.interval=7;
fieldSpecs.JOURNAL_FEED.push(['auto','Carousel auto advance','select',['false','true']],['interval','Carousel seconds (4–30)','number']);
fieldSpecs.PROJECT_EXPLORER.unshift(['layout','Layout','select',['TABS','STACKED']]);
fieldSpecs.JOURNAL_FEED.unshift(['layout','Layout','select',['GRID','CAROUSEL']]);
// Standalone types keep their own IDs and editable data even where field shapes overlap.
const siteWidgets={
  'STACKED_SLIDER':['PROJECT_EXPLORER',{layout:'STACKED',auto:'true'},'project deck portfolio cards','layout'],
  'FEATURED_PROJECT_SLIDER':['PROJECT_EXPLORER',{layout:'TABS',auto:'true',heading:'Featured projects'},'portfolio slideshow','layout'],
  'JOURNAL_CAROUSEL':['JOURNAL_FEED',{layout:'CAROUSEL',auto:'true',limit:6},'posts blog slider','layout'],
  'FLOATING_CARDS':['GALLERY',{items:['demo-listing','demo-motion','demo-pack'].map((file,i)=>({url:'/assets/'+file+'.svg',alt:'Sample artwork '+(i+1),caption:''}))},'floating image gallery'],
  'CORE_SKILLS':['SKILLS_TOOLS',{mode:'CORE',eyebrow:'EXPERTISE',heading:'Core skills'},'skills capabilities','mode'],
  'SOFTWARE_TOOLS':['SKILLS_TOOLS',{mode:'TOOLS',eyebrow:'TOOLKIT',heading:'Software & tools'},'software apps tools','mode'],
  'TRUST_SECTION':['IMAGE_TEXT_SPLIT',{eyebrow:'WHY WORK WITH ME',heading:'From brief to delivery',text:'Explain how you work with clients and what they can expect.',imageSide:'LEFT',label:'Explore the work'},'why trust image'],
  'ANIMATED_RIBBON':[null,{text:'Branding | Design | Motion',speed:24,direction:'LEFT'},'running text ticker marquee'],
  'TYPEWRITER_HEADING':[null,{eyebrow:'INTRODUCTION',heading:'I work across',text:'Branding | Design | Motion',speed:80},'typing animated headline'],
  'SERVICE_CARDS':['FEATURE_CARDS',{eyebrow:'SERVICES',heading:'How I can help'},'service grid'],
  'BRAND_MARQUEE':['TRUST_STRIP',{mode:'MARQUEE'},'clients logos running strip','mode'],
  'INTERACTIVE_HERO':['HERO',{image:'/assets/home-hero-default.png',imageAlt:'Abstract lighting study'},'mouse pointer intro'],
  'FLOATING_MOCKUP':['IMAGE_TEXT_SPLIT',{image:'/assets/studio-phone-sample.svg',imageAlt:'Sample design',heading:'Your work in context'},'mobile phone device preview'],
  'CONTACT_FORM':['CONTACT',{},'quote booking inquiry message'],
  'ANIMATED_COUNTER':['STATS',{items:[{value:'01',label:'Brief'},{value:'02',label:'Design'},{value:'03',label:'Handoff'}]},'metrics numbers stats']
};
for(const [type,[base,overrides,keywords,fixed]] of Object.entries(siteWidgets)){
  defaults[type]={...clone(defaults[base]||{}),...overrides};
  if(base)fieldSpecs[type]=fieldSpecs[base].filter(([key])=>key!==fixed);
  widgetAliases[type]=keywords;
}
fieldSpecs.TRUST_SECTION.push(['points','Highlights · separate with |','textarea']);
defaults.TRUST_SECTION.points='Clear process | Regular reviews | Final handoff';
fieldSpecs.ANIMATED_RIBBON=[['text','Labels · separate with |','textarea'],['speed','Loop duration (seconds)','number'],['direction','Direction','select',['LEFT','RIGHT']]];
fieldSpecs.TYPEWRITER_HEADING=[['eyebrow','Eyebrow','text'],['heading','Heading','text'],['text','Phrases · separate with |','textarea'],['speed','Time per character (ms)','number']];
function prepareCatalog(){
  if(catalogSource===boot)return;
  catalogSource=boot;
  catalog=widgetDefinitions.map(([group,type,label,description])=>({
    group,type,label,description,search:terms([group,type,label,description,widgetAliases[type]].join(' '))
  }));
  const select=$('#widgetGroup'),previous=select.value;
  select.length=1;
  select.add(new Option('Site widgets','SITE_WIDGETS'));
  for(const group of new Set(catalog.map(item=>item.group)))select.add(new Option(group[0]+group.slice(1).toLowerCase(),group));
  select.value=previous;
}
function updateWidgetContext(){
  const counts=new Map(),placement=$('#widgetPlacement'),previous=placement.value;
  walk(current?.blocks||[],block=>{counts.set(block.type,(counts.get(block.type)||0)+1)});
  for(const badge of $('#widgetLibrary').querySelectorAll('[data-uses]')){
    const count=counts.get(badge.dataset.uses)||0;
    badge.hidden=!count;
    badge.textContent=count?'×'+count:'';
    badge.title=count+' on this page';
  }
  const selected=findBlock(selectedId),container=['SECTION','COLUMNS'].includes(selected?.type);
  placement.replaceChildren(new Option(container?'Inside '+selected.type.toLowerCase():'End of page','auto'));
  if(selected){
    placement.add(new Option('Before selection','before'));
    placement.add(new Option('After selection','after'));
    if(container)placement.add(new Option('End of page','end'));
  }
  if([...placement.options].some(o=>o.value===previous))placement.value=previous;
  placement.disabled=!selected||!canEditContent();
}
function previewWidget(button){
  const type=button.dataset.tryWidget,card=button.closest('.widget-entry').querySelector('.widget-card');
  const dialog=document.createElement('dialog');
  dialog.className='studio-widget-demo';
  dialog.setAttribute('aria-label','Widget preview');
  dialog.innerHTML='<header><strong></strong><button type="button" data-exit>Close</button></header><iframe title="Widget example" sandbox="allow-scripts allow-same-origin"></iframe><footer><span>Preview only · No draft changes</span><button type="button" data-add>Insert widget</button></footer>';
  dialog.querySelector('strong').textContent=card.querySelector('strong').textContent;
  const frame=dialog.querySelector('iframe'),add=dialog.querySelector('[data-add]');
  dialog.querySelector('[data-exit]').onclick=()=>dialog.close();
  add.disabled=!canEditContent()||!current;
  add.onclick=()=>{dialog.close();card.click()};
  dialog.onclose=()=>{dialog.remove();button.focus({preventScroll:true})};
  frame.onload=()=>{
    if(!dialog.open||!frame.contentWindow?.PageStudioRenderer)return;
    frame.contentWindow.PageStudioRenderer.render({page:{blocks:[newBlock(type)],hideNavigation:true},dynamic:boot.dynamic,trustedOrigins:[],editor:true,device});
    frame.contentDocument.addEventListener('click',event=>event.preventDefault(),true);
    frame.contentDocument.body.style.background='#0a0d0b';
    const sheet=frame.contentDocument.createElement('style');
    sheet.textContent='[data-drop-parent],.ps-editor [data-drop-parent]{display:none!important}.ps-editor [data-block-id]{outline:none!important;cursor:default}';
    frame.contentDocument.head.append(sheet);
  };
  frame.src=$('#studioCanvas').src;
  document.body.append(dialog);dialog.showModal();
}
$('#widgetLibrary').addEventListener('click',event=>{
  const button=event.target.closest('[data-try-widget]');
  if(button)previewWidget(button);
});
function renderWidgets(){
  prepareCatalog();
  const words=terms($('#widgetSearch').value).split(' '),group=$('#widgetGroup').value;
  const onlyPins=$('#widgetPinned').getAttribute('aria-pressed')==='true',root=$('#widgetLibrary');
  const items=catalog.filter(item=>(!group||item.group===group||(group==='SITE_WIDGETS'&&Object.hasOwn(siteWidgets,item.type)))&&(!onlyPins||pinned.has(item.type))&&words.every(word=>item.search.includes(word)));
  $('#widgetResults').textContent=items.length+' of '+catalog.length+' widgets';
  $('#widgetReset').hidden=!group&&!onlyPins&&!words[0];
  const editable=canEditContent();
  root.innerHTML=items.map(({group,type,label,description})=>`
    <div class="widget-entry">
      <button class="widget-card" type="button" draggable="false" data-widget-type="${esc(type)}" ${editable?'':'disabled'} aria-label="Add ${esc(label)}" aria-describedby="hint-${esc(type)}">
        <svg aria-hidden="true" viewBox="0 0 24 24"><path d="${widgetIcons[group]||widgetIcons.LAYOUT}"/></svg>
        <span><small class="widget-kind">${esc(group)} <b data-uses="${esc(type)}"></b></small>
        <strong>${esc(label)}</strong><small id="hint-${esc(type)}">${esc(description)}</small></span><span class="widget-drag-handle" aria-hidden="true">⠿ DRAG</span>
      </button>
      <button type="button" class="widget-preview-open" data-try-widget="${esc(type)}" aria-label="Preview ${esc(label)}">Preview ↗</button><button type="button" class="widget-pin" data-pin="${esc(type)}" aria-label="Pin ${esc(label)}" title="Pin on this browser" aria-pressed="${pinned.has(type)}">${pinned.has(type)?'★':'☆'}</button>
    </div>`).join('')||'<p class="widget-empty">'+(onlyPins&&!pinned.size?'No pins yet. Select a star beside a widget to keep it here.':'No matches. Try fewer words or reset the filters.')+'</p>';
  updateWidgetContext();
}
$('#widgetGroup').onchange=renderWidgets;
$('#widgetPinned').onclick=event=>{
  const button=event.currentTarget;
  button.setAttribute('aria-pressed',String(button.getAttribute('aria-pressed')!=='true'));
  renderWidgets();
};
$('#widgetReset').onclick=()=>{
  $('#widgetSearch').value='';$('#widgetGroup').value='';
  $('#widgetPinned').setAttribute('aria-pressed','false');renderWidgets();$('#widgetSearch').focus();
};
$('#widgetSearch').addEventListener('keydown',event=>{
  if(event.isComposing)return;
  if(event.key==='Enter'){event.preventDefault();$('#widgetLibrary .widget-card:not(:disabled)')?.focus()}
  if(event.key==='Escape'&&event.currentTarget.value){event.preventDefault();event.currentTarget.value='';renderWidgets()}
});
$('#widgetLibrary').addEventListener('click',event=>{
  const pin=event.target.closest('[data-pin]');
  if(pin){
    const type=pin.dataset.pin;
    if(pinned.has(type))pinned.delete(type);else pinned.add(type);
    try{localStorage.setItem(pinKey,JSON.stringify([...pinned]))}catch{$('#widgetFeedback').textContent='Pins are available for this session only.'}
    renderWidgets();
    ($$('#widgetLibrary [data-pin]').find(item=>item.dataset.pin===type)||$('#widgetPinned')).focus({preventScroll:true});
    return;
  }
  const card=event.target.closest('[data-widget-type]');
  if(!card||!canEditContent())return;
  if(!current)return toast('Create or select a page first.',true);
  const type=card.dataset.widgetType,position=$('#widgetPlacement').value,selected=selectedId&&locate(selectedId);
  const relative=selected&&['before','after'].includes(position);
  const parent=relative?selected.parent?.id||'root':position==='auto'&&['SECTION','COLUMNS'].includes(selected?.block.type)?selected.block.id:'root';
  const index=relative?selected.index+Number(position==='after'):undefined;
  flushInspectorDraft();
  const block=newBlock(type);
  insertBlock(block,parent,index);
  if(selectedId===block.id){
    $('#widgetFeedback').textContent=card.querySelector('strong').textContent+' added';
    if(matchMedia('(max-width:820px)').matches)$('#inspectorForm').scrollIntoView({block:'start'});
  }
});
// Pointer capture keeps the drag in this document while crossing the canvas iframe.
let widgetDrag=null,ignoreWidgetClick=false;
function clearWidgetDrag(){
  if(!widgetDrag)return;
  widgetDrag.zone?.classList.remove('is-over');
  widgetDrag.ghost?.remove();
  document.body.classList.remove('studio-widget-dragging');
  try{widgetDrag.card.releasePointerCapture(widgetDrag.pointerId)}catch{}
  widgetDrag=null;
}
function canvasDropTarget(x,y){
  const frame=$('#studioCanvas'),rect=frame.getBoundingClientRect(),doc=frame.contentDocument;
  if(!doc||x<rect.left||x>rect.right||y<rect.top||y>rect.bottom)return null;
  const sx=rect.width/frame.offsetWidth||1,sy=rect.height/frame.offsetHeight||1;
  const px=(x-rect.left)/sx,py=(y-rect.top)/sy;
  const scroller=doc.scrollingElement;
  if(scroller){if(py<45)scroller.scrollTop-=18;else if(py>frame.clientHeight-45)scroller.scrollTop+=18}
  const hit=doc.elementFromPoint(px,py);
  const direct=hit?.closest('[data-drop-parent]');
  if(direct)return direct;
  let scope='root';
  for(let node=hit;node&&node!==doc.body;node=node.parentElement){
    if(node.matches('.ps-column-slot')){scope=node.querySelector('[data-drop-parent]')?.dataset.dropParent||scope;break}
    if(node.matches('[data-widget="SECTION"]')){scope=node.dataset.blockId;break}
  }
  let best=null,score=Infinity;
  for(const zone of doc.querySelectorAll('[data-drop-parent]')){
    if(zone.dataset.dropParent!==scope)continue;
    const bounds=zone.getBoundingClientRect();
    if(!bounds.width||!bounds.height)continue;
    const dx=Math.max(bounds.left-px,0,px-bounds.right);
    const distance=dx*3+Math.abs(py-(bounds.top+bounds.bottom)/2);
    if(distance<score){best=zone;score=distance}
  }
  return best;
}
$('#widgetLibrary').addEventListener('pointerdown',event=>{
  const card=event.target.closest('[data-widget-type]');
  if(!card||!current||!canEditContent()||event.button!==0||(event.pointerType==='touch'&&!event.target.closest('.widget-drag-handle')))return;
  clearWidgetDrag();
  widgetDrag={card,pointerId:event.pointerId,x:event.clientX,y:event.clientY,type:card.dataset.widgetType,active:false,zone:null};
  card.setPointerCapture(event.pointerId);
});
document.addEventListener('pointermove',event=>{
  const drag=widgetDrag;if(!drag||event.pointerId!==drag.pointerId)return;
  if(!drag.active&&Math.hypot(event.clientX-drag.x,event.clientY-drag.y)<7)return;
  if(!drag.active){
    drag.active=true;document.body.classList.add('studio-widget-dragging');
    drag.ghost=document.createElement('div');drag.ghost.className='widget-drag-ghost';drag.ghost.textContent=drag.card.querySelector('strong')?.textContent||drag.type;document.body.append(drag.ghost);
  }
  event.preventDefault();drag.ghost.style.left=(event.clientX+14)+'px';drag.ghost.style.top=(event.clientY+14)+'px';
  const zone=canvasDropTarget(event.clientX,event.clientY);
  if(zone!==drag.zone){drag.zone?.classList.remove('is-over');zone?.classList.add('is-over');drag.zone=zone}
},{passive:false});
document.addEventListener('pointerup',event=>{
  const drag=widgetDrag;if(!drag||event.pointerId!==drag.pointerId)return;
  const active=drag.active,zone=active?canvasDropTarget(event.clientX,event.clientY):null;
  const target=zone&&{parent:zone.dataset.dropParent,index:Number(zone.dataset.dropIndex)};
  clearWidgetDrag();
  if(active){
    ignoreWidgetClick=true;setTimeout(()=>ignoreWidgetClick=false,0);
    if(target&&current&&canEditContent()){flushInspectorDraft();insertBlock(newBlock(drag.type),target.parent,target.index);$('#widgetFeedback').textContent='Widget added to canvas.'}
    else $('#widgetFeedback').textContent='Drop on a highlighted canvas position to add the widget.';
  }
});
document.addEventListener('pointercancel',clearWidgetDrag);
document.addEventListener('keydown',event=>{if(event.key==='Escape')clearWidgetDrag()});
$('#widgetLibrary').addEventListener('click',event=>{if(ignoreWidgetClick){event.preventDefault();event.stopImmediatePropagation()}},true);
function renderPages(){const root=$('#pageList');root.innerHTML=boot.pages.map(page=>`<article class="studio-list-item ${page.id===current?.id?'active':''}" data-page-id="${esc(page.id)}"><div><strong>${esc(page.title)}</strong><small>${esc(page.path)} · ${new Date(page.updatedAt).toLocaleDateString()}</small></div><span class="studio-pill ${page.status==='PUBLISHED'?'live':''}">${esc(page.status)}</span></article>`).join('')||'<p class="panel-label">No custom pages yet.</p>';root.querySelectorAll('[data-page-id]').forEach(item=>item.onclick=()=>selectPage(item.dataset.pageId))}
function renderLibrary(){const templates=$('#templateList'),reusable=$('#reusableList');templates.innerHTML=boot.templates.map(item=>`<article class="studio-list-item" data-template-id="${esc(item.id)}"><div><strong>${esc(item.name)}</strong><small>${esc(item.category)} · ${esc(item.description||'')}</small></div><span class="studio-pill">USE</span></article>`).join('');templates.querySelectorAll('[data-template-id]').forEach(item=>item.onclick=()=>applyTemplate(item.dataset.templateId));reusable.innerHTML=boot.reusableBlocks.map(item=>`<article class="studio-list-item" data-reusable-id="${esc(item.id)}"><div><strong>${esc(item.name)}</strong><small>${esc(item.category)} · ${esc(item.mode)}</small></div><span class="studio-pill">INSERT</span></article>`).join('')||'<p class="panel-label">Save a selected widget to build your library.</p>';reusable.querySelectorAll('[data-reusable-id]').forEach(item=>{item.onclick=()=>{if(!current)return;const saved=boot.reusableBlocks.find(x=>x.id===item.dataset.reusableId),block=clone(saved.block);const rekey=value=>({...value,id:crypto.randomUUID(),children:(value.children||[]).map(rekey)}),copy=rekey(block);if(saved.mode==='GLOBAL'){copy.globalBlockId=saved.id;copy.globalVersion=saved.version}insertBlock(copy)}})}
function applyTemplate(id){if(!current)return toast('Select a page first.',true);const template=boot.templates.find(item=>item.id===id);if(!template)return;const append=current.blocks.length&&confirm('Append this template below the current widgets? Click Cancel to replace the current canvas.');if(current.blocks.length&&!append&&!confirm('Replace every widget on this draft page? A browser undo snapshot will be kept.'))return;remember();const rekey=block=>({...clone(block),id:crypto.randomUUID(),children:(block.children||[]).map(rekey)}),blocks=(template.blocks||[]).map(rekey);current.blocks=append?[...current.blocks,...blocks]:blocks;selectedId=null;changed(true,true);toast(`${template.name} applied.`)}
function renderPageInspector(){const form=$('#inspectorForm');$('#inspectorKicker').textContent='PAGE';$('#inspectorTitle').textContent='Page settings';if(!current){form.innerHTML='<p class="panel-label">Select or create a page.</p>';return}const termIds=current.termIds||(current.taxonomy||[]).map(x=>x.termId||x.term?.id),navOptions=['<option value="">GLOBAL NAVIGATION</option>',...boot.navigationPresets.map(x=>`<option value="${esc(x.id)}" ${current.navbarPresetId===x.id?'selected':''}>${esc(x.name)}</option>`)].join('');form.innerHTML=`<div class="publish-note"><strong>${esc(current.status)}</strong> · Saving keeps edits in the CMS. Only PUBLISH updates the live snapshot.</div><div class="inspector-section"><h3>Identity</h3><label>TITLE<input data-page="title" value="${esc(current.title)}"></label><label>SLUG<input data-page="slug" value="${esc(current.slug)}"></label><label>PUBLIC PATH<input data-page="path" value="${esc(current.path)}" ${boot.config.customPathsEnabled?'':'readonly'}></label><label>VISIBILITY<select data-page="visibility"><option ${current.visibility==='PUBLIC'?'selected':''}>PUBLIC</option><option ${current.visibility==='UNLISTED'?'selected':''}>UNLISTED</option><option ${current.visibility==='PRIVATE'?'selected':''}>PRIVATE</option></select></label><label>NAVIGATION PRESET<select data-page="navbarPresetId">${navOptions}</select></label></div><div class="inspector-section"><h3>Taxonomy</h3>${boot.taxonomy.filter(x=>['PAGE_CATEGORY','PAGE_TAG'].includes(x.type)).map(term=>`<label class="inspector-check"><input type="checkbox" data-term-id="${esc(term.id)}" ${termIds.includes(term.id)?'checked':''}> ${esc(term.name)} <small>${esc(term.type)}</small></label>`).join('')||'<p class="panel-label">Create categories or tags from Manage.</p>'}</div><div class="inspector-section"><h3>SEO</h3><label>SEO TITLE<input data-page="seoTitle" value="${esc(current.seoTitle||'')}"></label><label>DESCRIPTION<textarea data-page="seoDescription">${esc(current.seoDescription||'')}</textarea></label><label>OG IMAGE / CDN URL<input data-page="ogImage" value="${esc(current.ogImage||'')}"></label><div class="media-field-actions"><button type="button" id="chooseOgMedia">CHOOSE MEDIA</button><button type="button" id="clearOgMedia">CLEAR</button></div><label class="inspector-check"><input type="checkbox" data-page-check="includeSitemap" ${current.includeSitemap!==false?'checked':''}> INCLUDE IN SITEMAP</label><label class="inspector-check"><input type="checkbox" data-page-check="noIndex" ${current.noIndex?'checked':''}> NOINDEX</label></div><div class="inspector-actions"><button type="button" id="duplicatePage">DUPLICATE PAGE</button><button type="button" id="deletePage" class="danger">MOVE TO TRASH</button></div>`;form.querySelectorAll('[data-page]').forEach(input=>input.addEventListener('input',()=>{remember();current[input.dataset.page]=input.value||null;if(input.dataset.page==='slug'&&!boot.config.customPathsEnabled)current.path='/pages/'+input.value;changed()}));form.querySelectorAll('[data-page-check]').forEach(input=>input.onchange=()=>{remember();current[input.dataset.pageCheck]=input.checked;changed()});form.querySelectorAll('[data-term-id]').forEach(input=>input.onchange=()=>{remember();const id=input.dataset.termId,list=current.termIds||[];current.termIds=list.filter(x=>x!==id);if(input.checked)current.termIds.push(id);changed(false)});$('#chooseOgMedia').onclick=()=>openMediaPicker(media=>{remember();current.ogImage=media.url;changed()});$('#clearOgMedia').onclick=()=>{remember();current.ogImage='';changed()};$('#duplicatePage').onclick=duplicatePage;$('#deletePage').onclick=deletePage}
function creativeToolReferences(value){return [...new Set(String(value||'').split(/[\s,]+/).map(reference=>reference.trim()).filter(reference=>reference&&reference.length<=191))].slice(0,100)}
function flushInspectorDraft(){const block=findBlock(selectedId),form=$('#inspectorForm');if(!block||!form)return;block.data=block.data||{};block.style=block.style||{};block.responsive=block.responsive||{};let changedValue=false;const set=(target,key,value)=>{if(String(target[key]??'')===String(value??''))return;target[key]=value;changedValue=true};form.querySelectorAll('[data-block-data]').forEach(input=>{const key=input.dataset.blockData,previous=block.data[key],value=input.type==='number'||typeof previous==='number'?Number(input.value):typeof previous==='boolean'?input.value==='true':input.value;set(block.data,key,value)});form.querySelectorAll('[data-block-tool-ids]').forEach(input=>set(block.data,input.dataset.blockToolIds,creativeToolReferences(input.value)));form.querySelectorAll('[data-block-style]').forEach(input=>set(block.style,input.dataset.blockStyle,input.value));form.querySelectorAll('[data-block-style-number]').forEach(input=>set(block.style,input.dataset.blockStyleNumber,Number(input.value)||0));form.querySelectorAll('[data-block-responsive]').forEach(input=>set(block.responsive,input.dataset.blockResponsive,input.checked));const enabled=form.querySelector('[data-block-enabled]');if(enabled)set(block,'enabled',enabled.checked);if(changedValue){remember();changed(false)}}
function wordpressWidget(type){return ({SECTION:'core/group',COLUMNS:'core/columns',HERO:'core/cover',HEADING:'core/heading',TEXT:'core/paragraph',RICH_TEXT:'core/paragraph',BUTTON:'core/buttons',IMAGE:'core/image',GALLERY:'core/gallery',VIDEO:'core/embed',CTA:'core/group',STATS:'core/columns',QUOTE:'core/quote',FAQ:'core/details',SOCIAL_LINKS:'core/social-links',CUSTOM_CODE:'core/html'})[type]||'portfolio/custom-widget'}
function exportWordPress(){if(!current)return toast('Select a page first.',true);flushInspectorDraft();const media=new Set(),clean=value=>{if(Array.isArray(value))return value.map(clean);if(!value||typeof value!=='object')return value;return Object.fromEntries(Object.entries(value).filter(([key])=>!['editorLabel','columnSlot','animationData','js'].includes(key)).map(([key,item])=>[key,clean(item)]))},tokens=style=>Object.fromEntries(['theme','align','padding','marginTop','marginBottom','paddingX','paddingY','borderWidth','borderRadius','borderColor','backgroundColor','textColor'].filter(key=>style?.[key]!==undefined&&style[key]!=='').map(key=>[key,style[key]])),scan=value=>{if(typeof value==='string'&&(/^(?:https?:\/\/|\/)/.test(value))&&/\.(?:avif|gif|jpe?g|png|svg|webp)(?:\?|$)/i.test(value))media.add(value);else if(Array.isArray(value))value.forEach(scan);else if(value&&typeof value==='object')Object.values(value).forEach(scan)},map=blocks=>(blocks||[]).filter(block=>block.enabled!==false).map(block=>{scan(block.data);const executable=block.type==='CUSTOM_CODE'&&Boolean(block.data?.js);return {wordpressBlock:wordpressWidget(block.type),sourceWidget:block.type,attributes:clean(block.data||{}),designTokens:tokens(block.style),requiresManualReview:executable||wordpressWidget(block.type)==='portfolio/custom-widget',manualReviewReason:executable?'Custom JavaScript was intentionally omitted from the portable payload. Rebuild it in a trusted WordPress plugin or theme.':wordpressWidget(block.type)==='portfolio/custom-widget'?'Map this dynamic widget to a WordPress query/block before publishing.':null,children:map(block.children)}});const blocks=map(current.blocks),payload={format:'portfolio-page-studio-wordpress-handoff/v2',exportedAt:new Date().toISOString(),notice:'Portable content handoff. It never changes the current site. Dynamic widgets, embeds and executable code require manual review in WordPress.',page:{title:current.title,slug:current.slug,path:current.path,seoTitle:current.seoTitle,seoDescription:current.seoDescription,ogImage:current.ogImage,visibility:current.visibility},blocks,mediaManifest:[...media].map(url=>({sourceUrl:url,action:'IMPORT_AND_REMAP'})),migrationNotes:['Import media first and replace source URLs.','Map core/* blocks directly; map portfolio/custom-widget entries to audited query blocks or templates.','Review canonical URL, redirects, forms, analytics and consent before launch.','Custom JavaScript is not exported.']};const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=`${current.slug||'page'}-wordpress-handoff.json`;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);toast('Portable WordPress handoff downloaded. Your current site was not changed.')}
const repeaterSpecs={STATS:[['value','VALUE'],['label','LABEL']],FAQ:[['question','QUESTION'],['answer','ANSWER']],GALLERY:[['url','IMAGE / CDN URL'],['alt','ALT TEXT'],['caption','CAPTION']],EDITORIAL_SHOWCASE:[['title','TITLE'],['meta','EYEBROW'],['image','IMAGE / CDN URL'],['url','LINK URL']],COLLECTION_GRID:[['title','TITLE'],['text','DESCRIPTION'],['url','LINK URL']],FEATURE_CARDS:[['title','TITLE'],['text','DESCRIPTION'],['url','LINK URL']],OUTCOME_METRICS:[['value','VALUE'],['label','LABEL'],['detail','DETAIL']],PROCESS_TIMELINE:[['number','NUMBER'],['title','TITLE'],['text','DESCRIPTION']],SERVICE_PACKAGES:[['title','TITLE'],['text','DESCRIPTION'],['features','FEATURES (ONE PER LINE)'],['ctaLabel','CTA LABEL'],['url','CTA URL']],MEDIA_MOSAIC:[['url','IMAGE / CDN URL'],['alt','ALT TEXT'],['caption','CAPTION']]};
Object.assign(repeaterSpecs,{FLOATING_CARDS:repeaterSpecs.GALLERY,SERVICE_CARDS:repeaterSpecs.FEATURE_CARDS,ANIMATED_COUNTER:repeaterSpecs.STATS});
function repeaterHtml(block,key,label,value){const fields=repeaterSpecs[block.type]||[];return `<div class="studio-repeater"><span class="panel-label">${esc(label)}</span><div class="studio-repeater-list">${(Array.isArray(value)?value:[]).map((item,index)=>`<div class="studio-repeater-row" data-repeater-row="${index}">${fields.map(([field,name])=>`<label>${esc(name)}<input data-repeater-input="${esc(field)}" value="${esc(item?.[field]||'')}"></label>`).join('')}<div class="media-field-actions">${['GALLERY','FLOATING_CARDS','EDITORIAL_SHOWCASE','MEDIA_MOSAIC'].includes(block.type)?`<button type="button" data-repeater-media="${index}">CHOOSE MEDIA</button>`:''}<button type="button" data-repeater-remove="${index}">REMOVE</button></div></div>`).join('')}</div><button type="button" data-repeater-add="${esc(key)}">+ ADD ITEM</button></div>`}
function fieldHtml(block,[key,label,type,options]){const value=block.data?.[key];if(type==='select')return `<label>${esc(label)}<select data-block-data="${esc(key)}">${options.map(option=>`<option value="${esc(option)}" ${String(value)===String(option)?'selected':''}>${esc(option)}</option>`).join('')}</select></label>`;if(type==='creativeTool'){const published=boot?.dynamic?.creativeTools?.references||[],fallback=['F01','F02','F03','F04','F05','F06','M01','M02','M03','M04','M05','M06'],items=published.length?published:fallback.map(canonicalId=>({canonicalId,title:`${canonicalId} · publish tool to preview`}));return `<label>${esc(label)}<select data-block-data="${esc(key)}">${items.map(tool=>`<option value="${esc(tool.canonicalId)}" ${String(value)===String(tool.canonicalId)?'selected':''}>${esc(tool.canonicalId)} · ${esc(tool.title)}</option>`).join('')}</select></label><p class="panel-label">A stable tool reference is saved. Copy and media resolve from its published snapshot.</p>`}if(type==='toolIds')return `<label>${esc(label)}<textarea data-block-tool-ids="${esc(key)}" placeholder="F01\nF03\ncustom-tool-id">${esc(Array.isArray(value)?value.join('\n'):'')}</textarea></label><p class="panel-label">Optional, one published tool reference per line (up to 100). Leave empty to use the bounded filters.</p>`;if(type==='textarea')return `<label>${esc(label)}<textarea data-block-data="${esc(key)}">${esc(value||'')}</textarea></label>`;if(type==='json')return repeaterHtml(block,key,label,value);if(type==='lottie')return `<label>${esc(label)}<textarea data-lottie-json placeholder='{"v":"5.7.0","layers":[]}'>${esc(value?JSON.stringify(value,null,2):'')}</textarea></label><label class="lottie-file-input">OR CHOOSE .JSON FILE<input type="file" accept="application/json,.json" data-lottie-file></label><details class="lottie-source-guide"><summary>FIND SAFE MOTION JSON</summary><p>Use small animations for CTA arrows, loaders, success states, scroll cues, menu icons or service accents. Download a Lottie JSON file, then upload it above or paste its JSON.</p><div><a href="https://lottiefiles.com/free-animations" target="_blank" rel="noopener noreferrer">LOTTIEFILES ↗</a><a href="https://lordicon.com/icons" target="_blank" rel="noopener noreferrer">LORDICON ↗</a><a href="https://docs.lottiefiles.com/" target="_blank" rel="noopener noreferrer">FORMAT GUIDE ↗</a></div><small>Check each asset license. Lordicon free assets require attribution. Page Studio accepts .json, not .lottie archives.</small></details><p class="panel-label">JSON stays inside this page draft and does not consume Blob storage.</p>`;const mediaField=(block.type==='IMAGE'&&key==='url')||(['HERO','INTERACTIVE_HERO','TRUST_SECTION','FLOATING_MOCKUP'].includes(block.type)&&key==='image')||(block.type==='IMAGE_TEXT_SPLIT'&&key==='image');return `<label>${esc(label)}<input type="${type==='url'?'url':type==='number'?'number':'text'}" data-block-data="${esc(key)}" value="${esc(value??'')}"></label>${mediaField?`<div class="media-field-actions"><button type="button" data-choose-media="${esc(key)}">CHOOSE MEDIA</button><button type="button" data-clear-media="${esc(key)}">CLEAR</button></div>`:''}`}
function renderBlockInspector(block){const form=$('#inspectorForm');$('#inspectorKicker').textContent='WIDGET';$('#inspectorTitle').textContent=block.type.replaceAll('_',' ');form.innerHTML=`<div class="inspector-section"><h3>Content</h3>${(fieldSpecs[block.type]||[]).map(spec=>fieldHtml(block,spec)).join('')||'<p class="panel-label">This widget has no content fields.</p>'}</div><div class="inspector-section"><h3>Style</h3><label>THEME<select data-block-style="theme">${['DEFAULT','LIGHT','ACCENT'].map(x=>`<option ${block.style?.theme===x?'selected':''}>${x}</option>`).join('')}</select></label><label>ALIGNMENT<select data-block-style="align">${['LEFT','CENTER','RIGHT'].map(x=>`<option ${block.style?.align===x?'selected':''}>${x}</option>`).join('')}</select></label><label>VERTICAL PADDING<select data-block-style="padding">${['NONE','SMALL','MEDIUM','LARGE'].map(x=>`<option ${block.style?.padding===x?'selected':''}>${x}</option>`).join('')}</select></label></div><div class="inspector-section"><h3>Responsive visibility</h3>${['Desktop','Tablet','Mobile'].map(name=>`<label class="inspector-check"><input type="checkbox" data-block-responsive="hide${name}" ${block.responsive?.['hide'+name]?'checked':''}> HIDE ON ${name.toUpperCase()}</label>`).join('')}</div><div class="inspector-section"><h3>Structure</h3><label class="inspector-check"><input type="checkbox" data-block-enabled ${block.enabled!==false?'checked':''}> ENABLE WIDGET</label><div class="inspector-actions"><button type="button" id="moveBlockUp">MOVE UP</button><button type="button" id="moveBlockDown">MOVE DOWN</button><button type="button" id="duplicateBlock">DUPLICATE</button><button type="button" id="saveReusable">SAVE TO LIBRARY</button><button type="button" id="removeBlock" class="danger">REMOVE</button></div>${block.globalBlockId?`<p class="panel-label">LINKED GLOBAL BLOCK · VERSION ${esc(block.globalVersion||1)}</p><div class="inspector-actions"><button type="button" id="updateGlobal">UPDATE GLOBAL</button><button type="button" id="detachGlobal">DETACH</button></div>`:''}</div>`;form.querySelectorAll('[data-block-data]').forEach(input=>input.addEventListener('input',()=>{remember();let value=input.value;if(input.type==='number')value=Number(value);block.data[input.dataset.blockData]=value;changed()}));form.querySelectorAll('[data-block-json]').forEach(input=>input.addEventListener('change',()=>{try{const value=JSON.parse(input.value);remember();block.data[input.dataset.blockJson]=value;input.style.borderColor='';changed()}catch{input.style.borderColor='var(--danger)';toast('Structured list must be valid JSON.',true)}}));form.querySelectorAll('[data-block-style]').forEach(input=>input.onchange=()=>{remember();block.style[input.dataset.blockStyle]=input.value;changed()});form.querySelectorAll('[data-block-responsive]').forEach(input=>input.onchange=()=>{remember();block.responsive[input.dataset.blockResponsive]=input.checked;changed()});form.querySelectorAll('[data-choose-media]').forEach(button=>button.onclick=()=>openMediaPicker(media=>{remember();block.data[button.dataset.chooseMedia]=media.url;if(!block.data.alt)block.data.alt=media.alt||media.title||media.originalName||'';changed()}));form.querySelectorAll('[data-clear-media]').forEach(button=>button.onclick=()=>{remember();block.data[button.dataset.clearMedia]='';changed()});form.querySelector('[data-block-enabled]').onchange=event=>{remember();block.enabled=event.target.checked;changed()};$('#moveBlockUp').onclick=()=>moveSelected(-1);$('#moveBlockDown').onclick=()=>moveSelected(1);$('#duplicateBlock').onclick=()=>duplicateBlock(block.id);$('#removeBlock').onclick=()=>{if(confirm('Remove this widget?'))removeBlock(block.id)};$('#saveReusable').onclick=()=>saveReusable(block);$('#updateGlobal')?.addEventListener('click',()=>updateGlobalBlock(block));$('#detachGlobal')?.addEventListener('click',()=>{remember();block.globalBlockId=null;block.globalVersion=null;changed();toast('Widget detached. Future global edits will not affect it.')})}
function bindRepeaterControls(form,block){form.querySelectorAll('[data-repeater-input]').forEach(input=>{input.addEventListener('focus',remember,{once:true});input.addEventListener('input',()=>{const index=Number(input.closest('[data-repeater-row]').dataset.repeaterRow),items=block.data.items||[];items[index][input.dataset.repeaterInput]=input.value;changed()})});form.querySelectorAll('[data-repeater-add]').forEach(button=>button.onclick=()=>{remember();const empty=Object.fromEntries((repeaterSpecs[block.type]||[]).map(([key])=>[key,'']));block.data[button.dataset.repeaterAdd]=[...(block.data[button.dataset.repeaterAdd]||[]),empty];changed(true,true)});form.querySelectorAll('[data-repeater-remove]').forEach(button=>button.onclick=()=>{remember();block.data.items.splice(Number(button.dataset.repeaterRemove),1);changed(true,true)});form.querySelectorAll('[data-repeater-media]').forEach(button=>button.onclick=()=>openMediaPicker(media=>{remember();const item=block.data.items[Number(button.dataset.repeaterMedia)];item.url=media.url;if(!item.alt)item.alt=media.alt||media.title||media.originalName||'';changed(true,true)}))}
function renderBlockInspectorV2(block){
 const form=$('#inspectorForm');$('#inspectorKicker').textContent='WIDGET';$('#inspectorTitle').textContent=block.type.replaceAll('_',' ');block.style=block.style||{};
 const select=(key,label,values)=>`<label>${label}<select data-block-style="${key}">${values.map(value=>`<option value="${value}" ${String(block.style[key]??'')===value?'selected':''}>${value}</option>`).join('')}</select></label>`;
 const number=(key,label,min=-240,max=600)=>`<label>${label}<input type="number" min="${min}" max="${max}" data-block-style-number="${key}" value="${esc(Number(block.style[key])||0)}"></label>`;
 const text=(key,label,placeholder='')=>`<label>${label}<input data-block-style="${key}" value="${esc(block.style[key]||'')}" placeholder="${esc(placeholder)}"></label>`;
 form.innerHTML=`<div class="inspector-section"><h3>Content</h3>${(fieldSpecs[block.type]||[]).map(spec=>fieldHtml(block,spec)).join('')||'<p class="panel-label">This widget has no content fields.</p>'}</div><div class="inspector-section"><h3>Layout & appearance</h3>${select('theme','THEME',['DEFAULT','LIGHT','ACCENT'])}${select('align','ALIGNMENT',['LEFT','CENTER','RIGHT'])}${select('padding','PADDING PRESET',['NONE','SMALL','MEDIUM','LARGE'])}<div class="inspector-row">${number('marginTop','MARGIN TOP')}${number('marginBottom','MARGIN BOTTOM')}</div><div class="inspector-row">${number('paddingX','CUSTOM X PADDING',0)}${number('paddingY','CUSTOM Y PADDING',0)}</div><div class="inspector-row">${number('borderWidth','BORDER WIDTH',0,20)}${number('borderRadius','BORDER RADIUS',0,200)}</div>${text('borderColor','BORDER COLOR','#30352f')}${text('backgroundColor','BACKGROUND COLOR','#101310')}${text('textColor','TEXT COLOR','#f6f7f2')}</div><div class="inspector-section"><h3>Advanced</h3>${text('customClass','CUSTOM CSS CLASS','my-widget')}<label>CUSTOM CSS DECLARATIONS<textarea data-block-style="customCss" placeholder="box-shadow: 0 20px 60px rgba(0,0,0,.3);">${esc(block.style.customCss||'')}</textarea></label><p class="panel-label">Custom CSS accepts declarations for this widget only. Full HTML/CSS/JS belongs in the Custom Code widget.</p></div><div class="inspector-section"><h3>Responsive visibility</h3>${['Desktop','Tablet','Mobile'].map(name=>`<label class="inspector-check"><input type="checkbox" data-block-responsive="hide${name}" ${block.responsive?.['hide'+name]?'checked':''}> HIDE ON ${name.toUpperCase()}</label>`).join('')}</div><div class="inspector-section"><h3>Structure</h3><label class="inspector-check"><input type="checkbox" data-block-enabled ${block.enabled!==false?'checked':''}> ENABLE WIDGET</label><div class="inspector-actions"><button type="button" id="moveBlockUp">MOVE UP</button><button type="button" id="moveBlockDown">MOVE DOWN</button><button type="button" id="duplicateBlock">DUPLICATE</button><button type="button" id="saveReusable">SAVE TO LIBRARY</button><button type="button" id="removeBlock" class="danger">REMOVE</button></div>${block.globalBlockId?`<p class="panel-label">LINKED GLOBAL BLOCK · VERSION ${esc(block.globalVersion||1)}</p><div class="inspector-actions"><button type="button" id="updateGlobal">UPDATE GLOBAL</button><button type="button" id="detachGlobal">DETACH</button></div>`:''}</div>`;
 if(block.type==='COLUMNS'){const responsiveSection=[...form.querySelectorAll('.inspector-section')].find(section=>section.querySelector('h3')?.textContent==='Responsive visibility');responsiveSection?.insertAdjacentHTML('afterbegin',`<div class="inspector-row"><label>TABLET COLUMNS<select data-block-responsive-number="tabletColumns">${[1,2,3,4].map(value=>`<option value="${value}" ${Number(block.responsive?.tabletColumns||Math.min(Number(block.data.columns)||2,2))===value?'selected':''}>${value}</option>`).join('')}</select></label><label>MOBILE COLUMNS<select data-block-responsive-number="mobileColumns">${[1,2].map(value=>`<option value="${value}" ${Number(block.responsive?.mobileColumns||1)===value?'selected':''}>${value}</option>`).join('')}</select></label></div>`)}
 const structureSection=[...form.querySelectorAll('.inspector-section')].find(section=>section.querySelector('h3')?.textContent==='Structure');structureSection?.insertAdjacentHTML('afterbegin',`<label>EDITOR LABEL<input data-editor-label value="${esc(block.style.editorLabel||'')}" placeholder="${esc(block.type.replaceAll('_',' '))}"></label><label class="inspector-check"><input type="checkbox" data-block-locked ${block.style.locked?'checked':''}> LOCK POSITION & DELETION</label><div class="inspector-actions"><button type="button" id="copyBlockStyle">COPY STYLE</button><button type="button" id="pasteBlockStyle" ${styleClipboard?'':'disabled'}>PASTE STYLE</button><button type="button" id="resetBlockStyle">RESET STYLE</button></div><p class="panel-label">Editor labels and locks affect the builder only, never the public copy.</p>`);
 if(block.type==='BEFORE_AFTER')for(const key of ['beforeImage','afterImage'])form.querySelector(`[data-block-data="${key}"]`)?.closest('label')?.insertAdjacentHTML('afterend',`<div class="media-field-actions"><button type="button" data-choose-media="${key}">CHOOSE MEDIA</button><button type="button" data-clear-media="${key}">CLEAR</button></div>`);
  form.querySelectorAll('[data-block-data]').forEach(input=>input.addEventListener(input.tagName==='SELECT'?'change':'input',()=>{remember();const key=input.dataset.blockData,previous=block.data[key];let value=input.value;if(input.type==='number'||typeof previous==='number')value=Number(value);else if(typeof previous==='boolean')value=value==='true';block.data[key]=value;if(block.type==='COLUMNS'&&key==='columns'&&fixedSlots(block).length)ensureFixedSlots(block,value);changed()}));
  form.querySelectorAll('[data-block-tool-ids]').forEach(input=>input.addEventListener('input',()=>{remember();block.data[input.dataset.blockToolIds]=creativeToolReferences(input.value);changed()}));
 if(block.type==='COLUMNS'&&!fixedSlots(block).length){const note=document.createElement('div');note.className='publish-note';note.innerHTML='<strong>LEGACY FLOW LAYOUT</strong> · Convert to independent column drop zones. Existing widgets are kept and distributed across the selected columns. <button type="button" id="upgradeColumnSlots">UPGRADE COLUMNS</button>';form.querySelector('.inspector-section')?.append(note);note.querySelector('#upgradeColumnSlots').onclick=()=>{remember();ensureFixedSlots(block,block.data.columns);changed(true,true);toast('Fixed column slots enabled.')}}
 form.querySelectorAll('[data-block-style]').forEach(input=>input.addEventListener(input.tagName==='TEXTAREA'?'input':'change',()=>{remember();block.style[input.dataset.blockStyle]=input.value;changed()}));
 form.querySelectorAll('[data-block-style-number]').forEach(input=>input.oninput=()=>{remember();block.style[input.dataset.blockStyleNumber]=Number(input.value)||0;changed()});
 form.querySelectorAll('[data-block-responsive]').forEach(input=>input.onchange=()=>{remember();block.responsive[input.dataset.blockResponsive]=input.checked;changed()});
 form.querySelectorAll('[data-block-responsive-number]').forEach(input=>input.onchange=()=>{remember();block.responsive[input.dataset.blockResponsiveNumber]=Number(input.value);changed()});
 form.querySelector('[data-editor-label]')?.addEventListener('input',event=>{remember();block.style.editorLabel=event.target.value.slice(0,80);changed()});
 form.querySelector('[data-block-locked]')?.addEventListener('change',event=>{remember();block.style.locked=event.target.checked;changed()});
 $('#copyBlockStyle')?.addEventListener('click',()=>{styleClipboard=clone(block.style);toast('Widget style copied.')});
 $('#pasteBlockStyle')?.addEventListener('click',()=>{if(!styleClipboard)return;remember();const editorLabel=block.style.editorLabel,locked=block.style.locked;block.style={...clone(styleClipboard),editorLabel,locked};changed(true,true);toast('Widget style pasted.')});
 $('#resetBlockStyle')?.addEventListener('click',()=>{if(!confirm('Reset this widget style and responsive visibility? Content will stay unchanged.'))return;remember();const editorLabel=block.style.editorLabel;block.style={...baseStyle(),editorLabel};block.responsive={hideDesktop:false,hideTablet:false,hideMobile:false};changed(true,true);toast('Widget styling reset.')});
 form.querySelectorAll('[data-choose-media]').forEach(button=>button.onclick=()=>openMediaPicker(media=>{remember();block.data[button.dataset.chooseMedia]=media.url;if(!block.data.alt&&!block.data.imageAlt){if(button.dataset.chooseMedia==='image')block.data.imageAlt=media.alt||media.title||media.originalName||'';else block.data.alt=media.alt||media.title||media.originalName||''}changed()}));
 form.querySelectorAll('[data-clear-media]').forEach(button=>button.onclick=()=>{remember();block.data[button.dataset.clearMedia]='';changed()});
 const parseLottie=value=>{if(!value.trim()){remember();block.data.animationData=null;changed();return}if(value.length>500000)throw new Error('Lottie JSON must be under 500 KB.');const parsed=JSON.parse(value);if(!parsed||typeof parsed!=='object'||Array.isArray(parsed))throw new Error('Lottie JSON must be an object.');remember();block.data.animationData=parsed;block.data.url='';changed();toast('Lottie JSON loaded into this page.')};
 form.querySelector('[data-lottie-json]')?.addEventListener('change',event=>{try{parseLottie(event.target.value);event.target.style.borderColor=''}catch(error){event.target.style.borderColor='var(--danger)';toast(error.message||'Invalid Lottie JSON.',true)}});
 form.querySelector('[data-lottie-file]')?.addEventListener('change',event=>{const file=event.target.files?.[0];if(!file)return;if(file.size>500000)return toast('Lottie JSON must be under 500 KB.',true);const reader=new FileReader();reader.onload=()=>{try{const value=String(reader.result||'');parseLottie(value);const area=form.querySelector('[data-lottie-json]');if(area)area.value=JSON.stringify(block.data.animationData,null,2)}catch(error){toast(error.message||'Invalid Lottie JSON file.',true)}};reader.readAsText(file)});
 form.querySelector('[data-block-enabled]').onchange=event=>{remember();block.enabled=event.target.checked;changed()};$('#moveBlockUp').onclick=()=>moveSelected(-1);$('#moveBlockDown').onclick=()=>moveSelected(1);$('#duplicateBlock').onclick=()=>duplicateBlock(block.id);$('#removeBlock').onclick=()=>{if(confirm('Remove this widget?'))removeBlock(block.id)};$('#saveReusable').onclick=()=>saveReusable(block);$('#updateGlobal')?.addEventListener('click',()=>updateGlobalBlock(block));$('#detachGlobal')?.addEventListener('click',()=>{remember();block.globalBlockId=null;block.globalVersion=null;changed();toast('Widget detached. Future global edits will not affect it.')});bindRepeaterControls(form,block)
}
function constrainSiteFields(form,block){
  const limits={limit:[1,block.type==='JOURNAL_CAROUSEL'?12:block.type.endsWith('SLIDER')?8:40],columns:[2,4],speed:block.type==='TYPEWRITER_HEADING'?[20,500]:[8,120],interval:[4,30]};
  form.querySelectorAll('input[type="number"][data-block-data]').forEach(input=>{
    const range=limits[input.dataset.blockData];
    if(!range)return;
    const [min,max]=range;
    input.min=min;
    input.max=max;
    input.title=min+'–'+max;
    const constrain=()=>{input.value=String(Math.max(min,Math.min(max,Math.round(Number(input.value)))))};
    input.addEventListener('change',()=>{const old=input.value;constrain();if(old!==input.value)input.dispatchEvent(new Event('input'))});
  });
  if(block.type==='ANIMATED_COUNTER'||block.type==='SERVICE_CARDS'||block.type==='FLOATING_CARDS'){
    const length=block.data.items.length;
    const add=form.querySelector('[data-repeater-add]');
    if(add&&length>=(block.type==='FLOATING_CARDS'?20:12))add.hidden=true;
    if(length<=1&&block.type!=='FLOATING_CARDS')form.querySelectorAll('[data-repeater-remove]').forEach(button=>button.hidden=true);
  }
}
function renderMotionControls(form,block){
  const motion=block.motion||{};
  const panel=document.createElement('div');
  panel.className='inspector-section';
  panel.innerHTML=`<h3>Animation</h3>
    <label>Entrance<select data-motion="effect">
    ${['NONE','FADE','RISE','ZOOM'].map(mode=>`<option ${mode===(motion.enabled?motion.effect||'FADE':'NONE')?'selected':''}>${mode}</option>`).join('')}
    </select></label>
    <label>Duration (ms)<input type="number" min="150" max="1600" step="50" data-motion="duration" value="${esc(motion.duration??600)}"></label>
    <label>Delay (ms)<input type="number" min="0" max="1000" step="50" data-motion="delay" value="${esc(motion.delay??0)}"></label>
    <p class="panel-label">Check entrance effects in Preview. Reduced motion is respected.</p>`;
  form.querySelector('.inspector-section')?.after(panel);
  panel.addEventListener('change',event=>{
    const input=event.target,key=input.dataset.motion;
    if(!key||!canEditContent())return;
    remember();
    block.motion??={};
    if(key==='effect'){
      block.motion.enabled=input.value!=='NONE';
      block.motion.effect=block.motion.enabled?input.value:'FADE';
    }else{
      const value=Math.max(Number(input.min),Math.min(Number(input.max),Number(input.value)));
      block.motion[key]=value;
      input.value=String(value);
    }
    changed();
  });
}
function renderInspector(){
 showQuickTools();
 updateWidgetContext();
 const block=findBlock(selectedId);
 if(block)renderBlockInspectorV2(block);else renderPageInspector();
 if(block)window.PageStudioResponsive.mount({form:$('#inspectorForm'),block,remember,changed,toast,initialDevice:device,onDevice:name=>document.querySelector('button[data-device='+name+']')?.click()});
 if(block)renderMotionControls($('#inspectorForm'),block);
 if(block&&Object.hasOwn(siteWidgets,block.type))constrainSiteFields($('#inspectorForm'),block);
 if(block?.type==='NAVIGATION'){
  const form=$('#inspectorForm'),contentSection=form.querySelector('.inspector-section');
  const options=boot.navigationPresets.map(menu=>`<option value="${esc(menu.id)}" ${block.data.source==='NAMED'&&block.data.menuSetId===menu.id?'selected':''}>${esc(menu.name)}${menu.isGlobal?' · GLOBAL':''}</option>`).join('');
  contentSection?.insertAdjacentHTML('afterbegin',`<label>MENU SET<select data-block-menu-set><option value="">GLOBAL DEFAULT</option>${options}</select></label><div class="inspector-actions"><a class="admin-btn" href="/admin.html?menuSet=${encodeURIComponent(block.data.menuSetId||'')}#admin-production-navigation" target="_blank" rel="noopener">EDIT SELECTED MENU ↗</a></div><p class="panel-label">Select a saved Menu Manager set. Changes to that set update every widget that uses it.</p>`);
  form.querySelector('[data-block-menu-set]')?.addEventListener('change',event=>{remember();block.data.menuSetId=event.target.value;block.data.source=event.target.value?'NAMED':'GLOBAL';changed(true,true)});
 }
 applyPermissions();
}
function selectPage(id){if(saving){toast('Wait for the draft save to finish before switching pages.',true);return}const page=boot.pages.find(item=>item.id===id);if(!page)return;if(dirty&&!confirm('Switch pages and discard unsaved browser changes?'))return;clearTimeout(saveTimer);saveFeedback('');current=clone(page);current.blocks=Array.isArray(current.blocks)?current.blocks:[];current.termIds=(current.taxonomy||[]).map(x=>x.termId||x.term?.id);selectedId=null;dirty=false;history=[];future=[];$('#studioCurrentTitle').textContent=current.title;$('#studioSaveState').textContent=current.status;$('#studioUnpublish').classList.toggle('hidden',current.status!=='PUBLISHED');$('#canvasEmpty').classList.add('hidden');$('#canvasViewport').classList.remove('hidden');renderPages();renderInspector();renderCanvas();updateHistoryButtons()}
async function savePage(automatic=false){if(!current||!dirty)return true;if(saving){const pending=savePromise?await savePromise:false;if(!pending)return false;return dirty?savePage(automatic):true} saving=true;const savingVersion=changeVersion;$('#studioSaveState').textContent=automatic?'AUTOSAVING…':'SAVING…';const task=(async()=>{try{const payload={...current,termIds:current.termIds||(current.taxonomy||[]).map(x=>x.termId||x.term?.id)};delete payload.taxonomy;delete payload.navbarPreset;const data=await api('/pages/'+current.id,{method:'PATCH',body:JSON.stringify(payload)});if(current?.id!==payload.id)return false;if(changeVersion===savingVersion)current={...current,...data.page,blocks:current.blocks};else current.updatedAt=data.page.updatedAt;const index=boot.pages.findIndex(x=>x.id===current.id);if(index>=0)boot.pages[index]={...boot.pages[index],...data.page,taxonomy:payload.termIds.map(termId=>({termId}))};if(changeVersion===savingVersion){dirty=false;saveFeedback('Last saved at '+new Date().toLocaleTimeString());$('#studioSaveState').textContent=automatic?'AUTOSAVED':'SAVED'}else{$('#studioSaveState').textContent='NEWER CHANGES PENDING';clearTimeout(saveTimer);saveTimer=setTimeout(()=>savePage(true),600)}renderPages();if(!automatic)toast('Draft saved. No media was copied.');return true}catch(error){$('#studioSaveState').textContent='SAVE FAILED';saveFeedback('Save failed. Retry or copy your changes before leaving.');toast(error.message,true);return false}finally{saving=false}})();savePromise=task;const result=await task;if(savePromise===task)savePromise=null;return result}
function showPreflight(issues,publishIntent=false){
  const dialog=$('#preflightDialog'),errors=issues.filter(issue=>issue.severity==='ERROR').length;
  $('#preflightSummary').textContent=errors?`${errors} required fix${errors===1?'':'es'} before publishing.`:issues.length?'No blocking errors. Review these suggestions before publishing.':'All checks passed. Your saved draft is ready.';
  const list=$('#preflightIssues');
  list.innerHTML=issues.map((issue,index)=>`<button type="button" class="preflight-issue" data-severity="${esc(issue.severity)}" data-issue="${index}"><small>${esc(issue.severity)} · ${issue.blockId?'GO TO WIDGET':'GO TO PAGE SETTINGS'}</small><span>${esc(issue.message)}</span></button>`).join('');
  list.querySelectorAll('[data-issue]').forEach(button=>button.onclick=()=>{
    const issue=issues[Number(button.dataset.issue)];dialog.close();selectedId=issue.blockId&&findBlock(issue.blockId)?issue.blockId:null;
    renderInspector();renderCanvas();if(selectedId)setTimeout(()=>focusCanvasBlock(selectedId),100);
    $('#inspectorForm').scrollIntoView({block:'nearest'});
  });
  $('#publishReviewed').hidden=!publishIntent||errors>0;
  if(!dialog.open)dialog.showModal();
}
async function reviewPage(publishIntent=false){
  if(!current)return toast('Select a page first.',true);
  flushInspectorDraft();const saved=await savePage(false);
  if(!saved||dirty)return toast('Review stopped because the latest draft could not be saved.',true);
  const id=current.id;
  try{const data=await api('/pages/'+id+'/preflight',{method:'POST',body:JSON.stringify({expectedUpdatedAt:current.updatedAt})});if(current?.id===id)showPreflight(data.issues||[],publishIntent)}catch(error){toast(error.message,true)}
}
function publishPage(){return reviewPage(true)}
async function publishReviewedPage(){if(!current)return;$('#preflightDialog').close();const saved=await savePage(false);if(!saved||dirty){toast('Publish stopped because the latest draft could not be saved.',true);return}try{const data=await api('/pages/'+current.id+'/publish',{method:'POST',body:JSON.stringify({expectedUpdatedAt:current.updatedAt})});Object.assign(boot.pages.find(x=>x.id===data.page.id)||{},data.page);
    if(current?.id!==data.page.id)return;
    if(dirty){
      current.updatedAt=data.page.updatedAt;
      current.status=data.page.status;
      current.publishedPath=data.page.publishedPath;
      $('#studioUnpublish').classList.toggle('hidden',current.status!=='PUBLISHED');
      $('#studioSaveState').textContent='UNSAVED CHANGES';
      renderPages();
      toast('Publication status updated. Your newer edits are still pending.');
      return;
    }
    current={...current,...data.page};$('#studioSaveState').textContent='PUBLISHED';$('#studioUnpublish').classList.remove('hidden');renderPages();renderInspector();toast(`Published at ${data.url}`)}catch(error){toast(error.message,true)}}
async function unpublishPage(){if(!current||current.status!=='PUBLISHED'||!confirm(`Unpublish “${current.title}”? Its public URL will stop serving this page.`))return;try{const data=await api('/pages/'+current.id+'/unpublish',{method:'POST',body:JSON.stringify({expectedUpdatedAt:current.updatedAt})});Object.assign(boot.pages.find(x=>x.id===data.page.id)||{},data.page);
    if(current?.id!==data.page.id)return;
    if(dirty){
      current.updatedAt=data.page.updatedAt;
      current.status=data.page.status;
      current.publishedPath=data.page.publishedPath;
      $('#studioUnpublish').classList.toggle('hidden',current.status!=='PUBLISHED');
      $('#studioSaveState').textContent='UNSAVED CHANGES';
      renderPages();
      toast('Publication status updated. Your newer edits are still pending.');
      return;
    }
    current={...current,...data.page};$('#studioSaveState').textContent='UNPUBLISHED';$('#studioUnpublish').classList.add('hidden');renderPages();renderInspector();toast('Page unpublished. Its draft remains editable.')}catch(error){toast(error.message,true)}}
async function duplicatePage(){try{const data=await api('/pages/'+current.id+'/duplicate',{method:'POST',body:'{}'});boot.pages.unshift(data.page);selectPage(data.page.id);toast('Page duplicated without copying media files.')}catch(error){toast(error.message,true)}}
async function deletePage(){if(!current||!confirm(`Move “${current.title}” to trash?`))return;try{await api('/pages/'+current.id,{method:'DELETE'});boot.pages=boot.pages.filter(x=>x.id!==current.id);current=null;selectedId=null;dirty=false;renderAll();toast('Page moved to trash.')}catch(error){toast(error.message,true)}}
async function saveReusable(block){const name=prompt('Reusable block name:',block.type.replaceAll('_',' '));if(!name)return;const mode=confirm('Keep this block globally linked? OK = GLOBAL, Cancel = independent reusable COPY.')?'GLOBAL':'COPY';try{const data=await api('/reusable-blocks',{method:'POST',body:JSON.stringify({name,category:widgetDefinitions.find(x=>x[1]===block.type)?.[0]||'CONTENT',mode,block})});boot.reusableBlocks.push(data.reusableBlock);if(mode==='GLOBAL'){block.globalBlockId=data.reusableBlock.id;block.globalVersion=data.reusableBlock.version;changed()}renderLibrary();toast('Saved to the reusable library.')}catch(error){toast(error.message,true)}}
async function updateGlobalBlock(block){if(!block.globalBlockId||!confirm('Update every page linked to this global block? Draft and public rendering will use the new version.'))return;try{const master=clone(block);master.globalBlockId=null;master.globalVersion=null;const data=await api('/reusable-blocks/'+block.globalBlockId,{method:'PATCH',body:JSON.stringify({block:master})});const index=boot.reusableBlocks.findIndex(x=>x.id===data.reusableBlock.id);if(index>=0)boot.reusableBlocks[index]=data.reusableBlock;block.globalVersion=data.reusableBlock.version;changed(true,true);renderLibrary();toast('Global block updated everywhere. Publish snapshots keep their page structure, while linked global content stays synchronized.')}catch(error){toast(error.message,true)}}
function renderMediaPicker(){const query=$('#mediaPickerSearch').value.trim().toLowerCase(),items=(boot.media||[]).filter(item=>!query||[item.filename,item.originalName,item.title,item.alt].some(value=>String(value||'').toLowerCase().includes(query))),root=$('#mediaPickerGrid');root.innerHTML=items.map(item=>`<button class="media-picker-item" type="button" data-media-id="${esc(item.id)}"><img src="${esc(item.url)}" alt=""><strong>${esc(item.title||item.originalName||item.filename)}</strong><small>${esc(item.width||'?')}×${esc(item.height||'?')} · ${formatBytes(item.size||0)}</small></button>`).join('')||'<p class="panel-label">No matching image assets. Upload from the existing Media Library, then reopen Page Studio.</p>';root.querySelectorAll('[data-media-id]').forEach(button=>button.onclick=()=>{const item=(boot.media||[]).find(x=>x.id===button.dataset.mediaId);if(item&&mediaTarget)mediaTarget(item);mediaTarget=null;$('#mediaPickerDialog').close()})}
function openMediaPicker(callback){mediaTarget=callback;$('#mediaPickerSearch').value='';renderMediaPicker();$('#mediaPickerDialog').showModal();setTimeout(()=>$('#mediaPickerSearch').focus(),50)}
async function refreshMediaPicker(){const button=$('#refreshMediaPicker');if(button){button.disabled=true;button.textContent='REFRESHINGâ€¦'}try{const latest=await api('/bootstrap');boot.media=latest.media||[];boot.usage=latest.usage||boot.usage;renderMediaPicker();toast(`${boot.media.length} image assets loaded.`)}catch(error){toast(error.message,true)}finally{if(button){button.disabled=false;button.textContent='REFRESH MEDIA'}}}
function openNewPage(){const dialog=$('#newPageDialog');$('#newPageTemplate').innerHTML=boot.templates.map(x=>`<option value="${esc(x.id)}">${esc(x.name)} — ${esc(x.category)}</option>`).join('');$('#newPageTitle').value='';$('#newPageSlug').value='';delete $('#newPageSlug').dataset.touched;dialog.showModal();$('#newPageTitle').focus()}
async function createPage(event){event.preventDefault();const title=$('#newPageTitle').value.trim(),slug=$('#newPageSlug').value.trim(),template=boot.templates.find(x=>x.id===$('#newPageTemplate').value);if(!title||!slug)return;try{const data=await api('/pages',{method:'POST',body:JSON.stringify({title,slug,path:'/pages/'+slug,blocks:clone(template?.blocks||[]),templateKey:template?.slug,status:'DRAFT',visibility:'PUBLIC'})});boot.pages.unshift(data.page);$('#newPageDialog').close();selectPage(data.page.id);toast('Draft page created. It is not public.')}catch(error){toast(error.message,true)}}
$$('[data-close-new-page]').forEach(button=>button.addEventListener('click',()=>$('#newPageDialog').close('cancel')));
function managerCard(title,text,actions=''){return `<article class="manager-card"><h3>${esc(title)}</h3><p>${esc(text)}</p>${actions}</article>`}
function renderManager(name){activeManager=name;const root=$('#managerPanel');if(name==='settings'){const used=boot.usage.mediaBytes,quota=boot.usage.configuredMediaQuota,percent=quota?Math.min(100,used/quota*100):0;root.innerHTML=`${managerCard('Activation','CMS access and public delivery are separate safety switches.',`<label class="inspector-check"><input id="configCms" type="checkbox" ${boot.config.cmsEnabled?'checked':''}> CMS ENABLED</label><label class="inspector-check"><input id="configPublic" type="checkbox" ${boot.config.publicEnabled?'checked':''}> PUBLIC CUSTOM PAGES</label><label class="inspector-check"><input id="configPaths" type="checkbox" ${boot.config.customPathsEnabled?'checked':''}> CUSTOM TOP-LEVEL PATHS</label>`)}${managerCard('New widget defaults','Applied across Page Studio when you insert a new widget. Existing pages keep their own styles.',widgetDefaultsForm())}${managerCard('Free-tier guard',`${formatBytes(used)} / ${formatBytes(quota)} stored · ${boot.usage.mediaAssets} assets. Page saves perform zero Blob writes.`,`<div class="usage-meter"><span style="width:${percent}%"></span></div><label class="inspector-check"><input id="configFree" type="checkbox" ${boot.config.freeTierMode?'checked':''}> FREE-TIER MODE</label><label>MAX REVISIONS<input id="configRevisions" type="number" min="5" max="50" value="${boot.config.maxRevisions}"></label><button id="saveConfig">SAVE SETTINGS</button>`)}`;$('#saveConfig').onclick=saveConfig;return}
 if(name==='taxonomy'){root.innerHTML=`${managerCard('New taxonomy','Organize pages and reusable widgets without changing public URLs.',`<label>NAME<input id="termName"></label><label>TYPE<select id="termType"><option>PAGE_CATEGORY</option><option>PAGE_TAG</option><option>WIDGET_CATEGORY</option></select></label><button id="addTerm">ADD TERM</button>`)}<div class="studio-list">${boot.taxonomy.map(term=>`<div class="studio-list-item"><div><strong>${esc(term.name)}</strong><small>${esc(term.type)} · ${esc(term.slug)}</small></div><button data-delete-term="${esc(term.id)}">×</button></div>`).join('')}</div>`;$('#addTerm').onclick=addTerm;root.querySelectorAll('[data-delete-term]').forEach(button=>button.onclick=()=>deleteTerm(button.dataset.deleteTerm));return}
 if(name==='embeds'){root.innerHTML=`${managerCard('Trusted embed source','Only explicitly trusted HTTPS origins can render iframes.',`<label>NAME<input id="embedName"></label><label>HTTPS ORIGIN<input id="embedOrigin" placeholder="https://example.com"></label><button id="addEmbed">TRUST SOURCE</button>`)}<div class="studio-list">${boot.embedSources.map(source=>`<div class="studio-list-item"><div><strong>${esc(source.name)}</strong><small>${esc(source.origin)} · ${source.enabled?'ACTIVE':'DISABLED'}</small></div><button data-delete-embed="${esc(source.id)}">×</button></div>`).join('')}</div>`;$('#addEmbed').onclick=addEmbed;root.querySelectorAll('[data-delete-embed]').forEach(button=>button.onclick=()=>deleteEmbed(button.dataset.deleteEmbed));return}
 if(name==='navigation'){renderNavigationManager();return}
 if(name==='revisions'){renderRevisions();return}}
const renderManagerWithoutRoleGuard=renderManager;
renderManager=function(name){if(['settings','taxonomy','embeds','navigation'].includes(name)&&!canManageGlobalControls()){activeManager='revisions';$('#managerPanel').innerHTML=managerCard('Administrator control','Your role can edit assigned content, but global activation, navigation, taxonomy and trusted-source settings are restricted to administrators.');applyPermissions();return}const result=renderManagerWithoutRoleGuard(name);applyPermissions();return result};
function widgetDefaultsForm(){
  return Object.entries(window.PageStudioResponsive.presets).map(([name,values])=>{
    const key=name+'Preset',selected=boot.config.widgetDefaults?.[key]||'INHERIT';
    const options=values.map(value=>'<option value="'+value+'" '+(value===selected?'selected':'')+'>'+value.replaceAll('_',' ')+'</option>').join('');
    return '<label>'+name.toUpperCase()+'<select data-default-style="'+key+'">'+options+'</select></label>';
  }).join('');
}
async function saveConfig(){try{const data=await api('/config',{method:'PATCH',body:JSON.stringify({widgetDefaults:Object.fromEntries($$('#managerPanel [data-default-style]').map(select=>[select.dataset.defaultStyle,select.value])),cmsEnabled:$('#configCms').checked,publicEnabled:$('#configPublic').checked,customPathsEnabled:$('#configPaths').checked,freeTierMode:$('#configFree').checked,maxRevisions:Number($('#configRevisions').value)})});boot.config=data.config;renderManager('settings');renderInspector();toast('Page Studio settings saved.')}catch(error){toast(error.message,true)}}
async function addTerm(){const name=$('#termName').value.trim();if(!name)return;try{const data=await api('/taxonomy',{method:'POST',body:JSON.stringify({name,type:$('#termType').value})});boot.taxonomy.push(data.term);renderManager('taxonomy');toast('Taxonomy term added.')}catch(error){toast(error.message,true)}}
async function deleteTerm(id){if(!confirm('Archive this taxonomy term? Pages will not be deleted.'))return;try{await api('/taxonomy/'+id,{method:'DELETE'});boot.taxonomy=boot.taxonomy.filter(x=>x.id!==id);renderManager('taxonomy')}catch(error){toast(error.message,true)}}
async function addEmbed(){const name=$('#embedName').value.trim(),origin=$('#embedOrigin').value.trim();if(!name||!origin)return;try{const data=await api('/embed-sources',{method:'POST',body:JSON.stringify({name,origin,allowIframe:true})});boot.embedSources.push(data.source);renderManager('embeds');renderCanvas();toast('Trusted source added.')}catch(error){toast(error.message,true)}}
async function deleteEmbed(id){if(!confirm('Disable this trusted source? Existing embeds will show their fallback.'))return;try{await api('/embed-sources/'+id,{method:'DELETE'});const item=boot.embedSources.find(x=>x.id===id);if(item)item.enabled=false;renderManager('embeds');renderCanvas()}catch(error){toast(error.message,true)}}
function renderNavigationManager(){
 const root=$('#managerPanel');
 root.innerHTML=managerCard('Menu Manager','Edit links, publish revisions and assign menus in the CMS. Reload Studio after saving your page to refresh the list.','<a class="admin-btn" href="/admin.html?menuSet=#admin-production-navigation" target="_blank" rel="noopener">Open Menu Manager ↗</a>')+
 '<div class="studio-list">'+boot.navigationPresets.map(item=>'<a class="studio-list-item" href="/admin.html?menuSet='+encodeURIComponent(item.id)+'#admin-production-navigation" target="_blank" rel="noopener">'+esc(item.name)+' · '+esc(item.status||'')+' ↗</a>').join('')+'</div>';
}
function compareRevision(snapshot){
  if(!snapshot||!Array.isArray(snapshot.blocks))return '<p>Widget comparison is unavailable for this snapshot.</p>';
  const items=[];
  const show=value=>value===undefined?'—':typeof value==='string'?value:JSON.stringify(value);
  function diff(label,before,after){
    if(show(before)===show(after))return;
    const preview=value=>esc(show(value).slice(0,600))+(show(value).length>600?'…':'');
    items.push('<article><strong>'+esc(label)+'</strong><div><span><small>Revision</small>'+preview(before)+'</span><span><small>Current draft</small>'+preview(after)+'</span></div></article>');
  }
  for(const key of ['title','slug','path','seoTitle','seoDescription','ogImage','visibility','noIndex','noFollow','includeSitemap','navbarPresetId','hideNavigation','scheduledAt']){
    if(key in snapshot)diff('Page · '+key,snapshot[key],current[key]);
  }
  function index(blocks){
    const map=new Map();
    walk(blocks,(b,list,i,parent)=>{map.set(b.id,{block:b,position:(parent?.id||'Page')+' / '+(i+1)})});
    return map;
  }
  const old=index(snapshot.blocks),now=index(current.blocks);
  for(const id of new Set([...old.keys(),...now.keys()])){
    const a=old.get(id),b=now.get(id),widget=b?.block||a.block;
    const name=(widget.style?.editorLabel||widget.type.replaceAll('_',' '))+' · '+(b||a).position.split(' / ').pop();
    if(!a||!b){diff(name,a?'Present':undefined,b?'Added':undefined);continue}
    diff(name+' · position',a.position,b.position);
    for(const key of ['type','enabled','globalBlockId','globalVersion'])diff(name+' · '+key,a.block[key],b.block[key]);
    for(const group of ['data','style','responsive','motion']){
      const before=a.block[group]||{},after=b.block[group]||{};
      for(const key of new Set([...Object.keys(before),...Object.keys(after)]))diff(name+' · '+group+' / '+key,before[key],after[key]);
    }
  }
  return '<p>'+items.length+' differences · read only</p>'+items.join('');
}
async function renderRevisions(){
  const root=$('#managerPanel'),pageId=current?.id;
  if(!current){root.innerHTML=managerCard('Revision history','Select a page first.');return}
  root.innerHTML=managerCard('Revision history','Loading publish snapshots…');
  try{
    const data=await api('/pages/'+current.id+'/revisions');
    if(current?.id!==pageId||activeManager!=='revisions')return;
    root.innerHTML=data.revisions.map(row=>managerCard('Revision '+row.revision,new Date(row.createdAt).toLocaleString()+' · '+(row.summary||row.sourceAction),
      '<details class="revision-diff"><summary>Compare with draft</summary><div></div></details>'+
      (canEditContent()?'<button data-restore-revision="'+esc(row.id)+'">RESTORE AS DRAFT</button>':''))).join('')||managerCard('No revisions yet','A revision is created before publishing and restoring.');
    root.querySelectorAll('.revision-diff').forEach((details,i)=>details.ontoggle=()=>{
      if(details.open&&current?.id===pageId)details.querySelector('div').innerHTML=compareRevision(data.revisions[i].snapshot);
    });
    root.querySelectorAll('[data-restore-revision]').forEach(button=>button.onclick=()=>{if(current?.id===pageId)restoreRevision(button.dataset.restoreRevision)});
  }catch(error){if(current?.id===pageId&&activeManager==='revisions')root.innerHTML=managerCard('Could not load revisions',error.message)}
}
async function restoreRevision(id){
  if(!current||!confirm('Restore this revision as a draft? The current page will first be saved and snapshotted.'))return;
  if(!await savePage(false)||dirty)return;
  const reviewedVersion=changeVersion;
  try{const data=await api('/pages/'+current.id+'/revisions/'+id+'/restore',{method:'POST',body:JSON.stringify({expectedUpdatedAt:current.updatedAt})});Object.assign(boot.pages.find(x=>x.id===data.page.id)||{},data.page);
    if(current?.id!==data.page.id)return;
    if(reviewedVersion!==changeVersion){
      clearTimeout(saveTimer);
      $('#studioSaveState').textContent='UNSAVED CHANGES';
      toast('Revision restored on the server. Copy your more recent edits before reloading.',true);
      return;
    }
    clearTimeout(saveTimer);
    dirty=false;
    selectPage(data.page.id);
    renderAll();
    $('#studioSaveState').textContent='REVISION RESTORED';
    toast(data.notice)}catch(error){toast(error.message,true)}}
const formatBytes=value=>value>=1073741824?`${(value/1073741824).toFixed(2)} GB`:value>=1048576?`${(value/1048576).toFixed(1)} MB`:`${Math.round(value/1024)} KB`;
function navigatorTree(items,depth=0){return (items||[]).map(block=>`<button type="button" data-navigate-block="${esc(block.id)}" class="${block.id===selectedId?'active':''}" style="--layer-depth:${depth}"><span>${esc(block.style?.editorLabel||block.data?.heading||block.data?.title||block.type.replaceAll('_',' '))}</span><small>${esc(block.type.replaceAll('_',' '))}</small></button>${navigatorTree(block.children,depth+1)}`).join('')}
function focusCanvasBlock(id=selectedId){if(!id||!frameReady)return;$('#studioCanvas')?.contentWindow?.postMessage({type:'PAGE_STUDIO_FOCUS',id},location.origin)}
function renderStudioNavigator(){const list=$('#studioNavigatorList');if(!list)return;list.innerHTML=current?navigatorTree(current.blocks):'<p class="panel-label">Select a page to inspect its layers.</p>';list.querySelectorAll('[data-navigate-block]').forEach(button=>button.onclick=()=>{if(canEditContent())flushInspectorDraft();selectedId=button.dataset.navigateBlock;renderInspector();renderCanvas();renderStudioNavigator();setTimeout(()=>focusCanvasBlock(selectedId),120)})}
function toggleStudioNavigator(show){const panel=$('#studioNavigator'),button=$('#toggleStudioNavigator');panel.hidden=!show;button.setAttribute('aria-pressed',String(show));if(show)renderStudioNavigator()}
function renderAll(){renderWidgets();renderPages();renderLibrary();renderInspector();renderStudioNavigator();if(current){$('#canvasEmpty').classList.add('hidden');$('#canvasViewport').classList.remove('hidden');$('#studioCurrentTitle').textContent=current.title;renderCanvas()}else{$('#canvasEmpty').classList.remove('hidden');$('#canvasViewport').classList.add('hidden');$('#studioCurrentTitle').textContent='No page selected';$('#studioSaveState').textContent='SAFE / DRAFT FIRST'}$('#studioUnpublish').classList.toggle('hidden',current?.status!=='PUBLISHED');if(activeManager)renderManager(activeManager)}
 async function init(){try{boot=await api('/bootstrap');if(!boot.systemEnabled)throw new Error('Page Studio is disabled.');syncWidgetRegistry();renderAll();if(boot.pages[0])selectPage(boot.pages[0].id);$('#studioSaveState').textContent=canEditContent()?(current?.status||'READY'):'READ ONLY';applyPermissions();if(!boot.config.cmsEnabled){renderManager('settings');toast('Editing is paused. Re-enable CMS access from activation settings.',true)}}catch(error){$('#studioDisabled').classList.remove('hidden');$('#studioDisabled').innerHTML=`<div class="studio-disabled-card"><span>SYSTEM NOTICE</span><h1>Page Studio unavailable.</h1><p>${esc(error.message)}</p><a href="/admin.html">â† RETURN TO CMS</a></div>`}}
$('#widgetSearch').addEventListener('input',renderWidgets);$$('[data-studio-tab]').forEach(button=>button.onclick=()=>{$$('[data-studio-tab]').forEach(x=>x.classList.toggle('active',x===button));$$('[data-studio-panel]').forEach(panel=>panel.classList.toggle('hidden',panel.dataset.studioPanel!==button.dataset.studioTab));if(button.dataset.studioTab==='manage'&&!activeManager)renderManager('settings')});$$('[data-device]').forEach(button=>button.onclick=()=>{device=button.dataset.device;$$('[data-device]').forEach(x=>x.classList.toggle('active',x===button));$('#canvasViewport').dataset.device=device;$('.studio-responsive-controls')?.selectDevice(device);renderCanvas()});$$('[data-manager]').forEach(button=>button.onclick=()=>renderManager(button.dataset.manager));
if($('#studioCanvas').contentWindow?.PageStudioRenderer){enableCanvasEditing($('#studioCanvas').contentDocument);frameReady=true}
$('#studioCanvas').addEventListener('load',()=>{enableCanvasEditing($('#studioCanvas').contentDocument);frameReady=true;renderCanvas()});window.addEventListener('message',event=>{if(event.origin!==location.origin||event.source!==$('#studioCanvas').contentWindow)return;if(event.data?.type==='PAGE_STUDIO_READY'){frameReady=true;renderCanvas()}if(event.data?.type==='PAGE_STUDIO_SELECT'){if(canEditContent())flushInspectorDraft();selectedId=event.data.id;renderInspector();renderCanvas()}if(event.data?.type==='PAGE_STUDIO_DROP'&&current&&canEditContent()){flushInspectorDraft();if(event.data.widgetType)insertBlock(newBlock(event.data.widgetType),event.data.parentId,event.data.index);else if(event.data.blockId)moveBlock(event.data.blockId,event.data.parentId,event.data.index)}});
$('#deselectBlock').onclick=()=>{selectedId=null;renderInspector();renderCanvas()};$('#newPage').onclick=openNewPage;$('#emptyNewPage').onclick=openNewPage;$('#newPageTitle').addEventListener('input',()=>{if(!$('#newPageSlug').dataset.touched)$('#newPageSlug').value=$('#newPageTitle').value.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,80)});$('#newPageSlug').addEventListener('input',()=>$('#newPageSlug').dataset.touched='true');$('#newPageForm').addEventListener('submit',createPage);$('#studioSave').onclick=()=>savePage(false);$('#studioPublish').onclick=publishPage;$('#studioUnpublish').onclick=unpublishPage;$('#studioPreview').onclick=()=>current&&window.open('/page-studio-preview.html?id='+encodeURIComponent(current.id),'_blank','noopener');
$('#toggleStudioNavigator').onclick=()=>toggleStudioNavigator($('#studioNavigator').hidden);$('#closeStudioNavigator').onclick=()=>toggleStudioNavigator(false);
$('#studioCheck').onclick=()=>reviewPage(false);
$('#closePreflight').onclick=$('#dismissPreflight').onclick=()=>$('#preflightDialog').close();
$('#publishReviewed').onclick=publishReviewedPage;
$('#mediaPickerSearch').addEventListener('input',renderMediaPicker);{const footer=$('#mediaPickerDialog footer'),cancel=$('#cancelMediaPicker');if(footer&&cancel&&!$('#refreshMediaPicker')){const refresh=document.createElement('button');refresh.type='button';refresh.id='refreshMediaPicker';refresh.textContent='REFRESH MEDIA';footer.insertBefore(refresh,cancel)}$('#refreshMediaPicker').onclick=refreshMediaPicker}$('#closeMediaPicker').onclick=$('#cancelMediaPicker').onclick=()=>{mediaTarget=null;$('#mediaPickerDialog').close()};
$('#studioUndo').onclick=()=>{if(!history.length||!current)return;future.push(clone(current));current={...history.pop(),updatedAt:current.updatedAt,status:current.status,publishedPath:current.publishedPath};selectedId=null;changed(false);renderAll();updateHistoryButtons()};$('#studioRedo').onclick=()=>{if(!future.length||!current)return;history.push(clone(current));current={...future.pop(),updatedAt:current.updatedAt,status:current.status,publishedPath:current.publishedPath};selectedId=null;changed(false);renderAll();updateHistoryButtons()};window.addEventListener('beforeunload',event=>{if(dirty){event.preventDefault();event.returnValue=''}});document.addEventListener('keydown',event=>{if(event.defaultPrevented||event.target.closest?.('input,textarea,select,[contenteditable],dialog'))return;if(event.key==='Escape'&&selectedId){selectedId=null;renderInspector();renderCanvas()}});init();
$('#studioPreview').onclick=async()=>{if(!current)return;flushInspectorDraft();const saved=await savePage(false);if(!saved||dirty)return toast('Preview stopped because the latest draft could not be saved.',true);window.open('/page-studio-preview.html?id='+encodeURIComponent(current.id),'_blank','noopener')};
const savePageWithStableBlocks=savePage;
savePage=async function(automatic=false){const preservedBlocks=current?.blocks;const result=await savePageWithStableBlocks(automatic);if(current&&preservedBlocks){current.blocks=preservedBlocks;const cached=boot?.pages?.find(page=>page.id===current.id);if(cached)cached.blocks=clone(preservedBlocks)}return result};
document.addEventListener('click',event=>{const id=event.target?.closest?.('button')?.id;if(['studioSave','deselectBlock'].includes(id))flushInspectorDraft();if(id==='studioWordpress'){event.preventDefault();exportWordPress()}},true);
})();
