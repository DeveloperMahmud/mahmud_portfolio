import {once} from 'node:events';

// Keep the loopback server in the test process so Windows can close it reliably.
export default async function setup(config) {
  const previous=process.env.PORT;
  process.env.PORT=new URL(config.projects[0].use.baseURL).port;
  const {server}=await import('../scripts/static-preview-server.mjs');
  if(previous===undefined)delete process.env.PORT;
  else process.env.PORT=previous;
  if(!server.listening)await once(server,'listening');
  return async()=>{
    const closed=once(server,'close');
    server.close();
    server.closeAllConnections();
    await closed;
  };
}
