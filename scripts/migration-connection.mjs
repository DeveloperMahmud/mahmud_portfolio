// Use a dedicated session for Prisma's session-level migration lock.
// Derive it from the active branch URL so preview cannot target another database.
export function migrationConnection(raw) {
  if (!raw) return raw;
  let url;
  try { url = new URL(raw); } catch { return raw; }
  if (!['postgresql:', 'postgres:'].includes(url.protocol) ||
      !/^ep-[a-z0-9-]+-pooler\.(?:[a-z0-9-]+\.)+neon\.tech$/i.test(url.hostname)) return raw;
  url.hostname = url.hostname.replace(/-pooler\./i, '.');
  url.searchParams.delete('pgbouncer');
  return url.href;
}
