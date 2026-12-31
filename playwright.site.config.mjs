import {defineConfig} from '@playwright/test';
export default defineConfig({
  testDir:'./tests',testMatch:['behance-gallery.spec.mjs','site-audit.spec.mjs','work-phase5.spec.mjs','home-performance.spec.mjs','v2-visual.spec.mjs'],
  timeout:60000,workers:2,reporter:'list',outputDir:'test-results/site',
  use:{baseURL:'http://127.0.0.1:8832',channel:'chrome',reducedMotion:'reduce'},
  globalSetup:'./tests/admin-preview-setup.mjs',
  projects:[390,820,1440].map(width=>({name:String(width),use:{viewport:{width,height:900}}}))
});
