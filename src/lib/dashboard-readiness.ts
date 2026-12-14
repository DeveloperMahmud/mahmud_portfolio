export type DashboardReadinessCheck={label:string;pass:boolean|null};
export type DashboardReadinessGroup={label:string;action:string;checks:DashboardReadinessCheck[]};

export type DashboardReadinessInput={
  homepage:{initialized:boolean;published:boolean;draftMatchesPublished:boolean};
  skills:{total:number;visible:number};
  navigation:{enabled:boolean;total:number};
  seo:{initialized:boolean;metadataComplete:boolean;canonicalOrigin:boolean};
  projects:{published:number;drafts:number;metadataIssues:number};
};

export function dashboardUtcRanges(now:Date){
  const todayUtc=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate()));
  return {
    nextUtc:new Date(todayUtc.getTime()+86400000),
    currentSince:new Date(todayUtc.getTime()-29*86400000),
    previousSince:new Date(todayUtc.getTime()-59*86400000)
  };
}

function check(pass:boolean,success:string,failure:string):DashboardReadinessCheck{
  return {pass,label:pass?success:failure};
}

/**
 * Keep readiness rules independent from the dashboard UI so the CMS reports
 * the same facts everywhere. A null pass value means the check is informative
 * and cannot be proved from stored application state alone.
 */
export function dashboardReadiness(input:DashboardReadinessInput):DashboardReadinessGroup[]{
  return [
    {label:'Homepage',action:'homepage-studio',checks:[
      check(input.homepage.initialized,'Homepage Studio initialized','Homepage Studio has not been initialized'),
      check(input.homepage.published,'A published layout is live','No published Studio layout is live'),
      check(input.homepage.draftMatchesPublished,'Draft matches the published layout',input.homepage.published?'The draft differs from the published layout':'Review the draft before going live')
    ]},
    {label:'Skills',action:'skills',checks:[
      check(input.skills.total>0,'Skills and Tools have CMS entries','No skills or tools have been added'),
      check(input.skills.visible>0,'At least one entry is visible','No skills or tools are visible')
    ]},
    {label:'Navigation',action:'production-navigation',checks:[
      check(input.navigation.enabled,'Production navigation is enabled','Production navigation is disabled'),
      check(input.navigation.total>0,'Navigation has managed links','No managed navigation links')
    ]},
    {label:'SEO',action:'seo',checks:[
      check(input.seo.initialized,'Global SEO settings exist','Global SEO settings are missing'),
      check(input.seo.metadataComplete,'Default title and description are set','Default title or description is missing'),
      check(input.seo.canonicalOrigin,'Canonical origin is configured','Canonical origin is missing')
    ]},
    {label:'Projects',action:'projects',checks:[
      check(input.projects.published>0,'At least one project is published','No published projects'),
      check(input.projects.drafts===0,'No project drafts are waiting','Project drafts are waiting for review'),
      check(input.projects.metadataIssues===0,'Published projects have core metadata','Published projects have missing metadata')
    ]}
  ];
}

type MediaGroup = {provider:string; mimeType:string; _count:{_all:number}; _sum:{size:number|null}};

// Use the same snapshot for provider breakdown, storage bytes and image count.
export function dashboardMediaTotals(groups:MediaGroup[]){
  const providers=new Map<string,{name:string;records:number;bytes:number}>();
  let records=0,images=0,bytes=0;
  for(const group of groups){
    const count=group._count._all,size=group._sum.size??0;
    const entry=providers.get(group.provider)??{name:group.provider,records:0,bytes:0};
    entry.records+=count;
    entry.bytes+=size;
    providers.set(group.provider,entry);
    records+=count;
    bytes+=size;
    if(group.mimeType.startsWith('image/'))images+=count;
  }
  return {records,images,bytes,providers:[...providers.values()]};
}
