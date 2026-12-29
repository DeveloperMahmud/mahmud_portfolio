import assert from 'node:assert/strict';
import test from 'node:test';
import {cleanCmsAiSuggestion,cmsAiPrompt,cmsAiRequestSchema,cmsAiSensitiveReason,requestCmsAiSuggestion} from '../dist/src/lib/cms-ai.js';

const request={resourceType:'PROJECT',task:'IMPROVE_CLARITY',targetField:'description',sourceText:'A clear, factual project description selected by the editor.',contextTitle:'',confirmedDisclosure:true};

test('CMS AI requires explicit reviewed text and rejects likely credentials',()=>{
  assert.equal(cmsAiRequestSchema.safeParse({...request,confirmedDisclosure:false}).success,false);
  assert.equal(cmsAiRequestSchema.safeParse({...request,sourceText:'short'}).success,false);
  assert.match(cmsAiSensitiveReason('api_key = secret-value-12345'),/credential/i);
  assert.equal(cmsAiSensitiveReason(request.sourceText),'');
  assert.match(cmsAiPrompt(request),/Do not invent clients, results, metrics/);
  assert.equal(cleanCmsAiSuggestion('```text\nImproved copy.\n```'),'Improved copy.');
});

test('CMS AI fails over only for credential or quota errors and returns review text',async()=>{
  const calls=[];
  const fetchImpl=async(_url,options)=>{calls.push(options.headers['x-goog-api-key']);return calls.length===1?new Response('{}',{status:429}):Response.json({candidates:[{content:{parts:[{text:'Proposed copy.'}]}}]})};
  const value=await requestCmsAiSuggestion(request,{keys:['primary','secondary'],model:'fixture-model',fetchImpl});
  assert.deepEqual(calls,['primary','secondary']);
  assert.equal(value.suggestion,'Proposed copy.');
  assert.equal(value.status,200);
});

test('CMS AI stops after a non-retryable provider response',async()=>{
  let calls=0;const fetchImpl=async()=>{calls++;return new Response('{}',{status:400})};
  const value=await requestCmsAiSuggestion(request,{keys:['one','two'],fetchImpl});
  assert.equal(calls,1);assert.equal(value.status,400);assert.equal(value.suggestion,'');
});

test('admin module keeps suggestions review-first and never submits either CMS form',async()=>{
  const source=await import('node:fs/promises').then(fs=>fs.readFile('portfolio/admin-ai-assist.js','utf8'));
  assert.match(source,/confirmedDisclosure:true/);
  assert.match(source,/Nothing has been saved/);
  assert.match(source,/APPLY TO FIELD/);
  assert.doesNotMatch(source,/\.submit\(|requestSubmit\(|status:\s*['"]PUBLISHED/);
});

test('CMS AI route is role-scoped, rate-limited and records no prompt content',async()=>{
  const [source,helper]=await Promise.all(['src/routes/cms-ai.ts','src/lib/cms-ai.ts'].map(file=>import('node:fs/promises').then(fs=>fs.readFile(file,'utf8'))));
  assert.match(source,/limit:12/);
  assert.match(source,/\['ADMIN','EDITOR','WRITER'\]\.includes/);
  assert.match(helper,/confirmedDisclosure:z\.literal\(true\)/);
  assert.match(source,/service:'CMS AI assistance'/);
  assert.doesNotMatch(source,/metadata:\{[^}]*sourceText/);
  assert.doesNotMatch(source,/activityLog\.create/);
});

import {aiUsage,summarizeAi} from '../dist/src/lib/ai-usage.js';
import {leadClassification} from '../dist/src/lib/cms-ai.js';
test('AI suggestion tasks have strict boundaries, disclose only the image and count tokens',async()=>{
 const photo={task:'IMAGE_ALT',confirmedDisclosure:true,image:Buffer.from([255,216,255,224,255,217]).toString('base64')};
 assert.equal(cmsAiRequestSchema.safeParse({...photo,image:'not-jpeg'}).success,false);
 const input=cmsAiRequestSchema.parse({...photo,sourceText:'omitted'});
 let parts;
 const response=await requestCmsAiSuggestion(input,{model:'sample',keys:['fixture'],fetchImpl:async(_,opt)=>{
   parts=JSON.parse(opt.body).contents[0].parts;
   return Response.json({usageMetadata:{promptTokenCount:210,candidatesTokenCount:9,thoughtsTokenCount:2},candidates:[{content:{parts:[{thought:true,text:'internal'},{text:'Green design card'}]}}]});
 }});
 assert.equal(response.suggestion,'Green design card');
 assert.equal(parts[1].inlineData.data,photo.image);
 assert.doesNotMatch(JSON.stringify(parts),/omitted/);
 assert.deepEqual(response.usage,{model:'sample',inputTokens:210,outputTokens:11});
 const summary=summarizeAi([{service:'CMS AI assistance',metadata:response.usage},{service:'Assistant request',metadata:aiUsage('sample',null)}]);
 assert.equal(summary.models[0].cms,1);
 assert.equal(summary.unmetered,1);
 assert.equal(leadClassification.safeParse({topic:'WEB',priority:'URGENT',status:'WON'}).success,false);
 assert.equal(cmsAiRequestSchema.safeParse({...request,task:'PROJECT_DESCRIPTION',resourceType:'JOURNAL'}).success,false);
 assert.match(cmsAiPrompt({...request,task:'PROJECT_DESCRIPTION'}),/project description/);
});
