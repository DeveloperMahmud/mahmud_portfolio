type Hit={sessionHash:string|null;normalizedPath:string;source:string|null;eventType:string};

export function sessionConversions(events:Hit[]){
  // Reports arrive in timestamp order. Count each session once per outcome.
  const visits=new Map<string,{source:string;landing:string;started:boolean;converted:boolean}>();
  for(const e of events){
    if(!e.sessionHash)continue;
    let visit=visits.get(e.sessionHash);
    if(!visit){
      visit={source:e.source||'DIRECT',landing:e.normalizedPath,started:false,converted:false};
      visits.set(e.sessionHash,visit);
    }
    if(e.eventType==='form_start')visit.started=true;
    if(e.eventType==='inquiry_submit_success')visit.converted=true;
  }
  function summarize(field:'source'|'landing'){
    const groups=new Map<string,{label:string;sessions:number;starts:number;converted:number}>();
    for(const v of visits.values()){
      const label=v[field],entry=groups.get(label)||{label,sessions:0,starts:0,converted:0};
      entry.sessions++;
      if(v.started)entry.starts++;
      if(v.converted)entry.converted++;
      groups.set(label,entry);
    }
    return [...groups.values()].sort((a,b)=>b.converted-a.converted||b.sessions-a.sessions).slice(0,12);
  }
  let starts=0, converted=0;
  for(const visit of visits.values()){
    if(visit.started)starts++;
    if(visit.converted)converted++;
  }
  return {totals:{sessions:visits.size,starts,converted},sources:summarize('source'),landings:summarize('landing')};
}

export function classifySource(host:string|null){
  if(!host)return 'DIRECT';
  if(/(^|\.)(google\.(?:[a-z]{2,3}|co\.[a-z]{2}|com\.[a-z]{2})|bing\.com|duckduckgo\.com|yahoo\.com)$/i.test(host))return 'SEARCH';
  if(/(^|\.)(linkedin\.com|behance\.net|dribbble\.com|instagram\.com|facebook\.com|x\.com|twitter\.com|pinterest\.com)$/i.test(host))return 'SOCIAL';
  return 'REFERRAL';
}
