import {defineConfig} from '@playwright/test';

const sizes = [
  [320,568], [360,800], [375,812], [390,844], [430,932],
  [768,1024], [820,1180], [1024,768], [1280,800], [1366,768],
  [1440,900], [1536,864], [1920,1080], [2560,1440], [844,390]
];

export default defineConfig({
  testDir:'./tests', testMatch:'visual-matrix.spec.mjs',
  globalSetup:'./tests/admin-preview-setup.mjs',
  workers:2, timeout:90000,
  reporter:[['dot'],['html',{outputFolder:'playwright-report/visual-matrix',open:'never'}]],
  outputDir:'test-results/visual-matrix',
  snapshotPathTemplate:'{testDir}/visual-baselines/{platform}/{projectName}/{arg}{ext}',
  updateSnapshots:'none',
  use:{
    baseURL:'http://127.0.0.1:8845',
    channel:process.env.PLAYWRIGHT_CHANNEL || (process.platform==='win32'?'chrome':'chromium'),
    reducedMotion:'reduce', locale:'en-US', timezoneId:'UTC',
    screenshot:'only-on-failure', actionTimeout:20000
  },
  projects:sizes.map(([width,height])=>({
    name:height===390?'844x390':String(width),
    use:{viewport:{width,height}}
  }))
});
