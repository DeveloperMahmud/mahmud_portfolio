import {defineConfig} from '@playwright/test';

const port=process.env.ADMIN_TEST_PORT||'8811';
const baseURL='http://127.0.0.1:'+port;
export default defineConfig({
  testDir:'./tests',
  outputDir:'test-results/admin-editors-run',
  testMatch:['admin-editors-preview.spec.mjs','dashboard-preview.spec.mjs','media-optimize.spec.mjs','media-library.spec.mjs','business-documents.spec.mjs'],
  timeout:45_000,
  workers:1,
  reporter:'list',
  use:{baseURL,channel:'chrome'},
  globalSetup:'./tests/admin-preview-setup.mjs'
});
