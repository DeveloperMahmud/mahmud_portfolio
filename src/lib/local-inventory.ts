import {stat} from 'node:fs/promises';
import path from 'node:path';

export async function localFileExists(url:string,root=path.resolve('portfolio')){
  try{
    const rel=decodeURIComponent(url.split(/[?#]/,1)[0]);
    if(!/^\/(assets|uploads)\//.test(rel)||rel.includes('\\')||rel.split('/').includes('..'))return false;
    return (await stat(path.join(root,rel))).isFile();
  }catch{return false}
}

export async function localInventory(rows:{url:string,deletedAt:Date|null,filename:string}[],root?:string){
  const unresolved:{filename:string,trash:boolean}[]=[];
  let active=0,bundled=0;
  for(let i=0;i<rows.length;i+=20){
    await Promise.all(rows.slice(i,i+20).map(async row=>{
      if(!row.deletedAt)active++;
      if(!await localFileExists(row.url,root))unresolved.push({filename:row.filename,trash:!!row.deletedAt});
      else if(!row.deletedAt)bundled++;
    }));
  }
  return {active,bundled,unresolved,trashed:rows.length-active};
}
