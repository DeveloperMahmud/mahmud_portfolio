import {defineConfig} from '@playwright/test';
export default defineConfig({testDir:'./tests',testMatch:'admin-access-ui.spec.mjs',timeout:20_000,workers:1,reporter:'list',use:{baseURL:'http://127.0.0.1:8861',channel:'chrome',viewport:{width:390,height:844}},globalSetup:'./tests/admin-preview-setup.mjs'});
