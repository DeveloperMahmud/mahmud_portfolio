import type {Prisma} from '@prisma/client';
import {z} from 'zod';

export const portalMilestoneSchema=z.object({
  id:z.string().trim().min(1).max(80),
  label:z.string().trim().min(1).max(140),
  status:z.enum(['PENDING','IN_PROGRESS','COMPLETE','BLOCKED']).default('PENDING'),
  targetDate:z.string().date().optional().nullable(),
  note:z.string().trim().max(500).optional().nullable()
}).strict();

export const portalConfigSchema=z.object({
  phase:z.enum(['PLANNING','IN_PROGRESS','CLIENT_REVIEW','DELIVERY','COMPLETE']).default('PLANNING'),
  progress:z.number().int().min(0).max(100).default(0),
  summary:z.string().trim().max(1000).default(''),
  milestones:z.array(portalMilestoneSchema).max(30).default([])
}).strict();

export type PortalConfig=z.infer<typeof portalConfigSchema>;

export function parsePortalConfig(value:unknown):PortalConfig{
  const parsed=portalConfigSchema.safeParse(value);
  return parsed.success?parsed.data:portalConfigSchema.parse({});
}

// Every workspace mutation takes the same row lock before checking access.
// Concurrent writes then observe the latest committed status and version.
export async function lockReviewWorkspace(tx:Prisma.TransactionClient,id:string){
  await tx.$queryRaw`SELECT "id" FROM "ReviewWorkspace" WHERE "id" = ${id} FOR UPDATE`;
}
