import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

test('Ask MH settings stay bounded and keep secrets outside CMS',async()=>{
  const [publicRoute,maintenance,admin]=await Promise.all([
    readFile('src/routes/public.ts','utf8'),
    readFile('src/routes/maintenance.ts','utf8'),
    readFile('portfolio/admin-system-controls.js','utf8')
  ]);
  assert.match(maintenance,/maxOutputTokens:z\.number\(\)\.int\(\)\.min\(128\)\.max\(512\)/);
  assert.match(maintenance,/securityConfig:\{\.\.\.security,assistant\}/);
  assert.match(publicRoute,/if\(!assistant\.enabled\)return res\.status\(503\)/);
  assert.match(publicRoute,/maxOutputTokens:assistant\.maxOutputTokens/);
  assert.match(publicRoute,/assistant\.model\|\|String\(process\.env\.GEMINI_MODEL/);
  assert.doesNotMatch(admin,/GEMINI_API_KEY/);
  assert.match(admin,/Do not paste secrets/);
});
