import {defineConfig} from '@playwright/test';

export default defineConfig({
  testDir:'./tests',
  testMatch:'client-portal.spec.mjs',
  timeout:30000,
  workers:1,
  reporter:'list',
  outputDir:'test-results/client-portal',
  globalSetup:'./tests/admin-preview-setup.mjs',
  use:{baseURL:'http://127.0.0.1:'+(process.env.PORTAL_TEST_PORT||'8874'),channel:'chrome',reducedMotion:'reduce'},
  projects:[390,820,1440].map(width=>({name:String(width),use:{viewport:{width,height:900}}}))
});
