import {mkdir,copyFile} from 'node:fs/promises';
const dir='portfolio/vendor/pdf-reader';
await mkdir(dir,{recursive:true});
for(const name of ['build/pdf.min.mjs','build/pdf.worker.min.mjs','LICENSE']){
  await copyFile('node_modules/pdfjs-dist/'+name,dir+'/'+name.split('/').pop());
}
