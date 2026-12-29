import {Router} from 'express';
import rateLimit from 'express-rate-limit';
import {db} from '../lib/db.js';
import {leadClassification,cmsAiKeys,cmsAiRequestSchema,cmsAiSensitiveReason,requestCmsAiSuggestion} from '../lib/cms-ai.js';

const router=Router();
router.use(rateLimit({windowMs:15*60*1000,limit:12,standardHeaders:'draft-8',legacyHeaders:false}));
router.use((req,res,next)=>{
  const role=String(res.locals.currentUser?.role||'');
  if(!['ADMIN','EDITOR','WRITER'].includes(role))return res.status(403).json({error:'Content assistance is available to CMS writers and editors only.'});
  next();
});

router.get('/status',(_req,res)=>{
  const configured=cmsAiKeys().length>0;
  res.set('Cache-Control','private, no-store').json({configured,provider:'Gemini',privacy:'Only confirmed text or an approved image preview is sent to Gemini. Suggestions are never saved or published automatically.'});
});

router.post('/suggest',async(req,res)=>{
  const parsed=cmsAiRequestSchema.safeParse(req.body);
  if(!parsed.success)return res.status(400).json({error:'Select valid non-sensitive text and confirm the disclosure before requesting a suggestion.'});
  const input=parsed.data;
  const role=res.locals.currentUser?.role;
  if((input.task==='CLASSIFY'&&role!=='ADMIN')||(input.task==='IMAGE_ALT'&&role==='WRITER'))return res.status(403).json({error:'This action is unavailable for this role.'});
  if(input.task==='CLASSIFY'&&(/@|(?:\d[ .()+-]*){7}|https?:|www\./i.test(input.sourceText)))return res.status(400).json({error:'Remove contact details, links and long numbers before classification.'});
  const sensitive=input.task==='IMAGE_ALT'?'':cmsAiSensitiveReason(input.sourceText+('contextTitle'in input?' '+input.contextTitle:''));
  if(sensitive)return res.status(400).json({error:sensitive,code:'AI_SENSITIVE_TEXT'});
  const keys=cmsAiKeys();
  if(!keys.length)return res.status(503).json({error:'Gemini content assistance is not configured.',code:'AI_NOT_CONFIGURED'});
  try{
    const {status:upstreamStatus,model,suggestion,usage}=await requestCmsAiSuggestion(parsed.data,{keys});
    if(upstreamStatus<200||upstreamStatus>=300||!suggestion){
      const limited=upstreamStatus===429;
      await db.systemCheck.create({data:{service:'CMS AI assistance',status:limited?'LIMITED':'FAILED',metadata:{provider:'Gemini',task:parsed.data.task,...usage}}}).catch(()=>{});
      return res.status(limited?429:502).json({error:limited?'AI assistance is busy. Try again shortly.':'AI assistance is temporarily unavailable.',code:`AI_UPSTREAM_${upstreamStatus||'EMPTY'}`});
    }
    const record=(status:'ANSWERED'|'FAILED')=>db.systemCheck.create({data:{service:'CMS AI assistance',status,metadata:{provider:'Gemini',task:input.task,...usage}}}).catch(()=>{});
    if(input.task==='CLASSIFY'){
      let value;try{value=JSON.parse(suggestion)}catch{}
      const result=leadClassification.safeParse(value);
      await record(result.success?'ANSWERED':'FAILED');
      if(!result.success)return res.status(502).json({error:'No reliable classification returned. Review this lead manually.'});
      return res.set('Cache-Control','private, no-store').json({classification:result.data,reviewRequired:true});
    }
    await record('ANSWERED');
    res.set('Cache-Control','private, no-store').json({suggestion:input.task==='IMAGE_ALT'?suggestion.slice(0,250):suggestion,model,reviewRequired:true,disclosure:'Review and apply manually. This suggestion has not been saved or published.'});
  }catch(error){
    await db.systemCheck.create({data:{service:'CMS AI assistance',status:'FAILED',metadata:{provider:'Gemini'}}}).catch(()=>{});
    res.status(502).json({error:'AI assistance is temporarily unavailable. Your CMS draft has not changed.',code:'AI_UNAVAILABLE'});
  }
});

export default router;
