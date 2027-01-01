import {defineConfig} from '@playwright/test';

export default defineConfig({
  testDir:'./tests',outputDir:'test-results/assistant-controls',
  testMatch:'assistant-controls.spec.mjs',
  timeout:20_000,
  workers:1,
  reporter:'list',
  use:{baseURL:'http://127.0.0.1:8851',channel:'chrome'},
  globalSetup:'./tests/admin-preview-setup.mjs'
});
