import {defineConfig} from '@playwright/test';

export default defineConfig({
  testDir:'./tests',
  testMatch:'client-portal.spec.mjs',
  timeout:30000,
  workers:1,
  reporter:'list',
  outputDir:'test-results/client-portal',
  webServer:{command:'node scripts/static-preview-server.mjs',url:'http://127.0.0.1:8801/api/health',reuseExistingServer:true,env:{PORT:'8801'}},
  use:{baseURL:'http://127.0.0.1:8801',channel:'chrome',reducedMotion:'reduce'},
  projects:[390,1440].map(width=>({name:String(width),use:{viewport:{width,height:900}}}))
});
