import { PrismaClient } from '@prisma/client';

// Bound each application instance's pool independently of the host CPU count.
// Leave operator-supplied limits, proxy URLs and migration connections untouched.
export function applicationDatabaseUrl(raw:string|undefined){
  if(!raw||!/^postgres(?:ql)?:\/\//i.test(raw))return raw;
  const url=new URL(raw);
  if(url.searchParams.has('connection_limit'))return raw;
  const [base,fragment]=raw.split(/#(.*)/s);
  return base+(base.includes('?')?'&':'?')+'connection_limit=5'+(fragment===undefined?'':'#'+fragment);
}

const globalForPrisma=globalThis as unknown as {portfolioPrisma?:PrismaClient};
const datasourceUrl=applicationDatabaseUrl(process.env.DATABASE_URL);
export const db=globalForPrisma.portfolioPrisma??new PrismaClient(datasourceUrl?{datasourceUrl}:undefined);
if(process.env.NODE_ENV!=='production')globalForPrisma.portfolioPrisma=db;
