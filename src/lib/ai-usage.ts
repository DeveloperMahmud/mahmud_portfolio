// Count provider metadata only. Never persist prompts, images or responses here.
const count=(n:unknown)=>Number.isSafeInteger(n)&&Number(n)>=0&&Number(n)<=100000000?Number(n):undefined;
export function aiUsage(model:string,usage:any){
  const input=count(usage?.promptTokenCount);
  const generated=count(usage?.candidatesTokenCount);
  const thinking=count(usage?.thoughtsTokenCount)??0;
  if(input===undefined||generated===undefined)return {};
  return {model,inputTokens:input,outputTokens:generated+thinking};
}

export function summarizeAi(rows:{metadata:unknown;service:string}[]){
  const groups=new Map<string,{model:string;input:number;output:number;calls:number;cms:number}>();
  let unmetered=0;
  for(const row of rows){
    const meta=row.metadata as Record<string,unknown>|null;
    const name=meta?.model,input=count(meta?.inputTokens),output=count(meta?.outputTokens);
    if(typeof name!=='string'||!name||input===undefined||output===undefined){unmetered++;continue}
    const item=groups.get(name)??{model:name,input:0,output:0,calls:0,cms:0};
    item.input+=input;item.output+=output;item.calls++;if(row.service==='CMS AI assistance')item.cms++;
    groups.set(name,item);
  }
  return {models:[...groups.values()],unmetered,partial:rows.length>=5000};
}
