import {defineConfig} from '@playwright/test';
const executablePath=process.env.WEC_CHROMIUM_PATH;
const launchOptions=executablePath?{
  executablePath,
  args:['--no-sandbox','--no-zygote','--in-process-gpu','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-dev-shm-usage'],
  env:{...process.env,LD_LIBRARY_PATH:process.env.WEC_CHROMIUM_LIB||''}
}:{args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']};
export default defineConfig({
  testDir:'tests/browser',
  timeout:45000,
  workers:1,
  fullyParallel:false,
  reporter:'list',
  use:{browserName:'chromium',headless:true,baseURL:'http://127.0.0.1:4173',launchOptions,screenshot:'only-on-failure',trace:'retain-on-failure'},
  webServer:{command:'npm run preview -- --port 4173 --strictPort',url:'http://127.0.0.1:4173',timeout:30000,reuseExistingServer:!process.env.CI}
});
