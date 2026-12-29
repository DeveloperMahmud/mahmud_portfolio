import {test,expect} from '@playwright/test';

for(const width of [390,820,1440])test('lead documents, conversion, print and calendar at '+width,async({page},info)=>{
  await page.setViewportSize({width,height:900});
  const errors=[],docs=[];
  page.on('pageerror',e=>errors.push(e.message));
  const lead={id:'abc',name:'Test Client',email:'test@example.test',message:'Test',service:'Design',createdAt:new Date().toISOString(),followUpAt:new Date(Date.now()+3600000).toISOString(),tags:[],status:'NEW',priority:'NORMAL'};
  await page.route('**/api/**',route=>{
    const r=route.request();
    if(r.method()==='POST'){
      const document={...r.postDataJSON(),id:String(docs.length),updatedAt:new Date().toISOString()};
      docs.push(document);return route.fulfill({json:{document}});
    }
    return route.fulfill({json:{inquiries:[lead],documents:docs}});
  });
  await page.route('**/admin.html',r=>r.fulfill({contentType:'text/html',body:'<link rel="stylesheet" href="/lead-documents.css"><body data-cms-role="ADMIN"><div id="dashboardTab"></div><script src="/lead-documents.js"></script><script src="/admin-leads.js"></script></body>'}));
  page.setDefaultTimeout(8000);await page.goto('/admin.html');
  await page.evaluate(()=>window.loadLeadCenter());
  await page.getByText('Quotes & invoices',{exact:true}).click();
  await page.getByText('+ Quotation').click();
  const modal=page.locator('#leadDocs');
  await modal.locator('[name=rate]').fill('19.99');
  await modal.locator('[name=qty]').fill('3');
  await expect(modal.locator('output')).toContainText('59.97');
  expect(await modal.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
  await page.screenshot({path:info.outputPath('quote.png')});
  await modal.getByText('Save Quotation').click();
  await modal.getByText('Create invoice from this').click();
  await modal.locator('[name=status]').selectOption('PAID');
  await modal.getByText('Save Invoice').click();
  await expect(modal.locator('p')).toContainText('Saved copy');
  expect(docs.map(x=>x.status)).toEqual(['DRAFT','PAID']);
  await modal.getByText('← Documents').click();
  await modal.getByText('+ Proposal').click();
  await modal.locator('[name=rate]').fill('50');
  await page.evaluate(()=>{window.print=()=>{}});
  await modal.getByText('Print / Save PDF').click();
  await page.emulateMedia({media:'print'});
  await expect(page.locator('#bdPaper')).toBeVisible();
  await expect(page.locator('#bdPaper')).toContainText('Proposal');
  await expect(page.locator('#leadsTab')).toBeHidden();
  if(width===1440){
    const bytes=await page.pdf({format:'A4',path:info.outputPath('proposal.pdf')});
    const {getDocument}=await import('pdfjs-dist/legacy/build/pdf.mjs');
    const task=getDocument({data:new Uint8Array(bytes)});
    try{
      const pdf=await task.promise;
      const text=(await (await pdf.getPage(1)).getTextContent()).items.map(item=>item.str).join(' ');
      expect(text).toContain('Proposal');
      expect(text).toContain('50.00');
      expect(text).not.toContain('Lead Center');
    }finally{await task.destroy()}
  }
  await page.emulateMedia({media:'screen'});
  await page.evaluate(()=>window.dispatchEvent(new Event('afterprint')));
  page.once('dialog',d=>d.accept());
  await modal.getByText('Close',{exact:true}).click();
  const download=page.waitForEvent('download');
  await page.getByText('Calendar reminder').click();
  expect((await download).suggestedFilename()).toBe('follow-up.ics');
  expect(errors).toEqual([]);
});
