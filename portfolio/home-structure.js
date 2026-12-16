// Shared by the public homepage and the CMS structure editor.
(() => {
  const sections = [
    ['hero','Hero'], ['brands','Brand / Client Strip'], ['featured_slider','Featured Project Slider'],
    ['capabilities','Services'], ['amazon','Amazon / E-commerce'], ['selected_work','Selected Work'],
    ['editorial_modules','Editorial collections',false], ['about','About'], ['proof','Proof cards',false],
    ['skills','Core Skills'], ['tools','Tools'], ['creative_lab','Creative Lab'],
    ['trust','Why work with me'], ['why_me','Additional reasons',false], ['process','Creative Process'],
    ['statement','Designer Statement',false], ['clients','Client Testimonials'],
    ['stacked_sliders','Latest work'], ['journal','Journal'], ['faq','FAQ'], ['contact','Contact']
  ];
  const questions = [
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
