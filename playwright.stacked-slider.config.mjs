import {defineConfig} from '@playwright/test';

const port=process.env.STACKED_SLIDER_TEST_PORT||'8841';

export default defineConfig({
  outputDir:'test-results/stacked-slider',
  testDir:'./tests',
  testMatch:'stacked-slider.spec.mjs',
  timeout:60_000,
  expect:{timeout:12_000},
  workers:1,
  reporter:'list',
  use:{baseURL:`http://127.0.0.1:${port}`,channel:'chrome'},
  globalSetup:'./tests/admin-preview-setup.mjs'
});
