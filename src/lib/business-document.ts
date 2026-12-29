import {z} from 'zod';

export const documentInput=z.object({
  kind:z.enum(['QUOTE','PROPOSAL','INVOICE']),
  number:z.string().trim().toUpperCase().regex(/^[A-Z0-9][A-Z0-9/_-]{0,39}$/),
  status:z.enum(['DRAFT','SENT','ACCEPTED','DECLINED','PAID','VOID']),
  details:z.object({
    issuer:z.string().trim().min(1).max(200),client:z.string().trim().min(1).max(300),
    title:z.string().trim().min(1).max(150),currency:z.enum(['USD','BDT','EUR','GBP','CAD','AUD','INR']),
    issued:z.string().date(),due:z.string().date().nullable(),
    scope:z.string().max(6000),terms:z.string().max(3000),
    lines:z.array(z.object({label:z.string().trim().min(1).max(160),qty:z.number().int().min(1).max(10000),cents:z.number().int().min(0).max(1000000000)})).min(1).max(30)
  }),
  expectedUpdatedAt:z.string().datetime().optional()
}).refine(d=>!d.details.due||d.details.due>=d.details.issued,'Check the due date.')
.refine(d=>d.kind==='INVOICE'?!['ACCEPTED','DECLINED'].includes(d.status):d.status!=='PAID','Status does not match this document.');

export const documentBackup=z.object({id:z.string().min(1),inquiryId:z.string().min(1),createdAt:z.string().datetime(),updatedAt:z.string().datetime()})
  .and(documentInput);
export function documentTotal(details:z.infer<typeof documentInput>['details']){
  return details.lines.reduce((sum,line)=>sum+line.qty*line.cents,0);
}
