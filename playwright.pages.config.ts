import {defineConfig} from '@playwright/test';
export default defineConfig({
 testDir:'./tests/pages',
 use:{baseURL:'http://127.0.0.1:4175/algebraeveryday/',browserName:'chromium',viewport:{width:1100,height:900}},
 webServer:{command:'npm run preview:pages',url:'http://127.0.0.1:4175/algebraeveryday/',reuseExistingServer:!process.env.CI,timeout:30000}
});
