import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './tests/pages', timeout: 30000, fullyParallel: false, workers: 1,
  webServer: process.env.PAGES_URL ? undefined : { command: 'node scripts/serve-pages.mjs', url: 'http://127.0.0.1:4318/Cosmos/', timeout: 15000, reuseExistingServer: false },
  use: { baseURL: process.env.PAGES_URL ?? 'http://127.0.0.1:4318/Cosmos/', channel: process.env.PLAYWRIGHT_CHANNEL, headless: true,
    launchOptions: { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }, screenshot: 'only-on-failure', trace: 'retain-on-failure' },
  projects: [{ name: 'desktop', use: { viewport: { width: 1440, height: 1000 } } }, { name: 'mobile', use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } }],
  reporter: [['list'], ['json', { outputFile: process.env.PAGES_URL ? 'local/pages-live-results.json' : 'local/pages-results.json' }]],
});
