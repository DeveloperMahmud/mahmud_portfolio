import {defineConfig} from '@playwright/test';
export default defineConfig({
  outputDir:'test-results/monitor',
  testDir:'./tests',testMatch:'admin-monitor.spec.mjs',workers:1,reporter:'list',
  use:{baseURL:'http://127.0.0.1:8865',channel:'chrome'},
  projects:[390,820,1440].map(width=>({name:String(width),use:{viewport:{width,height:950}}})),
  globalSetup:'./tests/admin-preview-setup.mjs'
});
