import type { RequestHandler } from 'express';

// One bounded process-local window. Never retain paths, headers or visitor IDs.
const limit = 500;
const windowMinutes = 15;
export function createApiSnapshot(clock = () => performance.now()) {
  const samples: {at:number; ms:number; failed:boolean}[] = [];
  let cursor = 0;
  function record(ms:number, status:number) {
    samples[cursor] = {at:clock(), ms, failed:status >= 500};
    cursor = (cursor + 1) % limit;
  }
  const measure: RequestHandler = (_req, res, next) => {
    const start = clock();
    res.once('finish', () => record(clock() - start, res.statusCode));
    next();
  };
  function read() {
    const cutoff = clock() - windowMinutes * 60000;
    const recent = samples.filter(s => s.at > cutoff).sort((a,b) => a.ms - b.ms);
    const count = recent.length;
    const percentile = (p:number) => count ? Math.round(recent[Math.ceil(count*p)-1].ms) : null;
    return {count, limit, windowMinutes, p50Ms:percentile(.5), p95Ms:percentile(.95),
      serverErrors:recent.filter(s => s.failed).length};
  }
  return {measure, read, record};
}

export const publicApiSnapshot = createApiSnapshot();
