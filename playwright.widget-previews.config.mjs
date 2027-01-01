import {defineConfig} from '@playwright/test';

export default defineConfig({
  outputDir:'test-results/widget-previews',
  testDir:'./tests',
  testMatch:'studio-widget-previews.spec.mjs',
  timeout:20_000,
  workers:1,
  reporter:'list',
  use:{baseURL:'http://127.0.0.1:8862',channel:'chrome'},
  projects:[390,820].map(width=>({name:String(width),use:{viewport:{width,height:900}}})),
  globalSetup:'./tests/admin-preview-setup.mjs'
});
