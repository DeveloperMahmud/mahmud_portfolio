import {defineConfig} from '@playwright/test';

const port=process.env.STUDIO_AUDIT_PORT||'8821';
const baseURL=`http://127.0.0.1:${port}`;

export default defineConfig({
  testDir:'./tests',
  outputDir:'test-results/studio-audit-run',
  testMatch:['studio-widget-audit.spec.mjs','studio-draft-roundtrip.spec.mjs','studio-widget-previews.spec.mjs'],
  timeout:90_000,
  expect:{timeout:12_000},
  workers:1,
  reporter:'list',
  use:{baseURL,channel:process.platform==='win32'?'chrome':'chromium',trace:'retain-on-failure'},
  globalSetup:'./tests/admin-preview-setup.mjs'
});
