export function assistantKeys(env: NodeJS.ProcessEnv = process.env) {
  const primary = env.GEMINI_API_KEY_PRIMARY?.trim() || env.GEMINI_API_KEY?.trim() || '';
  const secondary = env.GEMINI_API_KEY_SECONDARY?.trim() || '';
  return {primary, secondary, keys: [...new Set([primary,secondary].filter(Boolean))]};
}

// Respect provider backoff locally. Keep at most the two active credentials.
export function createAssistantBackoff(now = Date.now) {
  const until = new Map<string,number>();
  function available(keys:string[]) {
    const time = now();
    for(const [key,end] of until)if(end<=time || !keys.includes(key))until.delete(key);
    return keys.filter(key=>!until.has(key));
  }
  function limit(key:string, header:string|null) {
    const time = now();
    const value = header?.trim() || '';
    const delay = /^\d+$/.test(value) ? Number(value)*1000 : Date.parse(value)-time;
    const ms = Number.isFinite(delay) && delay>0 ? Math.min(delay,3600000) : 30000;
    until.set(key, Math.max(until.get(key)||0,time+ms));
  }
  function retryAfter(keys:string[]) {
    return Math.max(1, Math.ceil((Math.min(...keys.map(key=>until.get(key) || now()))-now())/1000));
  }
  return {available,limit,retryAfter};
}
