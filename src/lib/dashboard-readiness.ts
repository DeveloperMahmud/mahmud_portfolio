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

/**
 * Keep readiness rules independent from the dashboard UI so the CMS reports
 * the same facts everywhere. A null pass value means the check is informative
 * and cannot be proved from stored application state alone.
 */
export function dashboardReadiness(input:DashboardReadinessInput):DashboardReadinessGroup[]{
  return [
    {label:'Homepage',action:'homepage-studio',checks:[
      {label:'Homepage Studio initialized',pass:input.homepage.initialized},
      {label:'A published layout is live',pass:input.homepage.published},
      {label:'Draft matches the published layout',pass:input.homepage.draftMatchesPublished}
    ]},
    {label:'Skills',action:'skills',checks:[
      {label:'Skills and Tools have CMS entries',pass:input.skills.total>0},
      {label:'At least one entry is visible',pass:input.skills.visible>0}
    ]},
    {label:'Navigation',action:'production-navigation',checks:[
      {label:'Production navigation is enabled',pass:input.navigation.enabled},
      {label:'Navigation has managed links',pass:input.navigation.total>0}
    ]},
    {label:'SEO',action:'seo',checks:[
      {label:'Global SEO settings exist',pass:input.seo.initialized},
      {label:'Default title and description are set',pass:input.seo.metadataComplete},
      {label:'Canonical origin is configured',pass:input.seo.canonicalOrigin}
    ]},
    {label:'Projects',action:'projects',checks:[
      {label:'At least one project is published',pass:input.projects.published>0},
      {label:'No project drafts are waiting',pass:input.projects.drafts===0},
      {label:'Published projects have core metadata',pass:input.projects.metadataIssues===0}
    ]}
  ];
}
