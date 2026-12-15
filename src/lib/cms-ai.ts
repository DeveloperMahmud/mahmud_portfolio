import {z} from 'zod';

export const cmsAiRequestSchema=z.object({
  resourceType:z.enum(['PROJECT','JOURNAL']),
  task:z.enum(['IMPROVE_CLARITY','PROOFREAD','WRITE_EXCERPT','WRITE_SEO_DESCRIPTION','CREATE_OUTLINE']),
  targetField:z.enum(['description','challenge','approach','process','results','excerpt','body','seoDescription']),
  sourceText:z.string().trim().min(20).max(8000),
  contextTitle:z.string().trim().max(180).optional().default(''),
  confirmedDisclosure:z.literal(true)
});

const credentialPatterns=[
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/i,
  /\b(?:api[_ -]?key|client[_ -]?secret|password|authorization)\s*[:=]\s*\S+/i,
  /\bbearer\s+[a-z0-9._~-]{12,}/i,
  /\bAIza[0-9A-Za-z_-]{30,}\b/
];

export function cmsAiSensitiveReason(text:string){
  return credentialPatterns.some(pattern=>pattern.test(text))?'Possible credential or secret detected. Remove it before using AI assistance.':'';
}

export function cmsAiPrompt(input:z.infer<typeof cmsAiRequestSchema>){
  const action={
    IMPROVE_CLARITY:'Improve clarity, flow and concision while preserving every factual claim.',
    PROOFREAD:'Correct grammar, spelling and punctuation while preserving meaning and voice.',
    WRITE_EXCERPT:'Write one concise excerpt from only the supplied material.',
    WRITE_SEO_DESCRIPTION:'Write one accurate search description, at most 155 characters.',
    CREATE_OUTLINE:'Create a concise outline using only facts present in the supplied material.'
  }[input.task];
  return `You are an editorial assistant inside an authenticated portfolio CMS. ${action} Do not invent clients, results, metrics, dates, services, awards, quotes, URLs or capabilities. Do not infer confidential facts. Return only the proposed replacement text with no preamble, code fence or publishing instruction. Resource: ${input.resourceType}. Target field: ${input.targetField}. Title supplied by editor: ${input.contextTitle||'(none)'}. Editor-selected source follows:\n\n${input.sourceText}`;
}

export function cleanCmsAiSuggestion(value:unknown){
  return String(value||'').trim().replace(/^```(?:\w+)?\s*/,'').replace(/\s*```$/,'').trim().slice(0,12000);
}

export function cmsAiKeys(env:NodeJS.ProcessEnv=process.env){
  return [...new Set([env.GEMINI_API_KEY_PRIMARY,env.GEMINI_API_KEY,env.GEMINI_API_KEY_SECONDARY].map(value=>String(value||'').trim()).filter(Boolean))];
}

export async function requestCmsAiSuggestion(input:z.infer<typeof cmsAiRequestSchema>,options:{keys?:string[];model?:string;fetchImpl?:typeof fetch}={}){
  const keys=options.keys||cmsAiKeys(),fetchImpl=options.fetchImpl||fetch;
  const model=String(options.model||process.env.GEMINI_MODEL||'gemini-3.5-flash-lite').trim().replace(/[^a-zA-Z0-9._-]/g,'')||'gemini-3.5-flash-lite';
  let upstreamStatus=0,payload:any={};
  for(const [index,key] of keys.entries()){
    const response=await fetchImpl(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,{
      method:'POST',headers:{'content-type':'application/json','x-goog-api-key':key},
      body:JSON.stringify({contents:[{role:'user',parts:[{text:cmsAiPrompt(input)}]}],generationConfig:{temperature:.25,maxOutputTokens:800}}),
      signal:AbortSignal.timeout(15000)
    });
    upstreamStatus=response.status;
    payload=await response.json().catch(()=>({}));
    if(response.ok)break;
    if(!keys[index+1]||![401,403,429].includes(response.status))break;
  }
  return {status:upstreamStatus,model,suggestion:cleanCmsAiSuggestion(payload?.candidates?.[0]?.content?.parts?.map((part:any)=>part?.text||'').join(''))};
}
