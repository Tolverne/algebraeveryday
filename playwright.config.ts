import {defineConfig} from '@playwright/test';
export default defineConfig({
  testDir:'./tests/browser',
  use:{baseURL:'http://127.0.0.1:4174',browserName:'chromium',viewport:{width:1100,height:900}},
  webServer:{command:'npm run preview',url:'http://127.0.0.1:4174',reuseExistingServer:!process.env.CI,timeout:30000},
});
