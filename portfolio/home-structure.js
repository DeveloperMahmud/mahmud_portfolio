// Shared by the public homepage and the CMS structure editor.
// Share only the initial public GETs. Editors, private previews and writes bypass this.
if (typeof document!=='undefined' && document.currentScript?.hasAttribute('data-home-reads') &&
    !new URLSearchParams(location.search).has('client') && !location.pathname.startsWith('/share/')) {
  const reads = new Map();
  const allowed = new Set(['/api/public/settings','/api/public/projects','/api/public/testimonials','/api/public/brands']);
  window.homePublicRead = async (url, options = {}) => {
    if (!allowed.has(url) || options.method || options.headers || options.body ||
        (options.credentials && options.credentials !== 'same-origin')) return fetch(url,options);
    options.signal?.throwIfAborted();
    let entry = reads.get(url);
    if (!entry || performance.now() - entry.at > 15000) {
      const controller = new AbortController();
      const timer = setTimeout(()=>controller.abort(),7500);
      const promise = fetch(url,{cache:'no-store',signal:controller.signal}).then(async response=>{
        const body = await response.text();
        if (!response.ok && reads.get(url) === entry) reads.delete(url);
        return {body,status:response.status};
      }).catch(error=>{
        if (reads.get(url) === entry) reads.delete(url);
        throw error;
      }).finally(()=>clearTimeout(timer));
      entry = {at:performance.now(),promise};
      reads.set(url,entry);
      setTimeout(()=>{if(reads.get(url)===entry)reads.delete(url)},15000);
    }
    const {body,status} = await entry.promise;
    options.signal?.throwIfAborted();
    return new Response(body || null,{status,headers:{'Content-Type':'application/json'}});
  };
  // Start independent reads together. Rendering still waits for CMS visibility
  // rules, and failures are evicted by the shared reader before a retry.
  for(const url of allowed)window.homePublicRead(url).catch(()=>{});
}
(() => {
  const sections = [
    ['hero','Hero & Personal Introduction'],
    ['selected_work','Selected Work'],
    ['brands','Brands & Collaborations'],
    ['capabilities','Core Services'],
    ['featured_case','Featured Case Study'],
    ['trust','Why Work With Me'],
    ['before_after','Before & After'],
    ['process','Creative Process'],
    ['clients','Client Testimonials'],
    ['about','About Me'],
    ['skills','Skills & Tools'],
    ['tools','Tools'],
    ['creative_lab','Creative Lab'],
    ['journal','Latest Journal'],
    ['faq','Frequently Asked Questions'],
    ['contact','Contact & Project Inquiry'],
    ['featured_slider','Featured Project Slider',false],
    ['amazon','Amazon / E-commerce',false],
    ['stacked_sliders','Latest Work Slider',false],
    ['editorial_modules','Editorial collections',false],
    ['proof','Proof cards',false],
    ['why_me','Additional reasons',false],
    ['statement','Designer Statement',false]
  ];
  const questions = [
    {question:'Do I need finished product photos to start?',answer:'A product link and a few sample shots are enough for an initial review. I can flag missing angles, scale references or close-ups before you plan a shoot.'},
    {question:'Can you adapt a listing for another product variant?',answer:'Send the original listing and identify what changes between variants. I’ll separate shared artwork from details like shade, dimensions and packaging that need a fresh check.'},
    {question:'What should I include in a project brief?', answer:'Share the product or brand, where the work will appear, the deliverables you need and any deadline. A reference or existing asset is helpful, even if the brief is still taking shape.'},
    {question:'How do I request a quote?', answer:'Use the contact form to describe the scope and timeline. Include the number of products, pages or formats so I can prepare a relevant quote.'},
    {question:'Can we work with an existing brand identity?', answer:'Yes. Share your guidelines, logo files and a few examples of the current design so the new work fits alongside it.'},
    {question:'Which files will I receive?', answer:'The final formats depend on where you plan to use the design. Mention print specifications, platform sizes and any editable source files you need when requesting a quote.'}
  ];
  function defaults(){
    return sections.map(([key,label,enabled=true],sortOrder)=>({key,label,enabled,sortOrder,
      config:key==='faq'?{items:questions.map(item=>({...item}))}:key==='selected_work'?{limit:6}:{}
    }));
  }
  window.HomeStructure={defaults,sections,questions};
})();
