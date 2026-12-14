import { defineConfig, devices } from '@playwright/test';

const desktop = { width: 1440, height: 900 };
const pixel = devices['Pixel 7'];
const iphone = devices['iPhone 15'];
const site = new URL(process.env.SITE_URL || 'https://new.mmills.io');
if (!site.pathname.endsWith('/')) site.pathname += '/';

export default defineConfig({
    testDir: './e2e',
    outputDir: 'test-results/',
    timeout: 75_000,
    expect: { timeout: 45_000 },
    workers: 1,
    retries: process.env.CI ? 1 : 0,
    reporter: [['list'], ['html', { outputFolder: 'playwright-report', open: 'never' }]],
    use: {
        trace: 'retain-on-failure',
        screenshot: 'only-on-failure',
        baseURL: site.href,
        navigationTimeout: 30_000,
        launchOptions: { args: ['--enable-unsafe-swiftshader'] },
    },
    projects: [
        {
            name: 'desktop',
            use: { ...devices['Desktop Chrome'], viewport: desktop, video: { mode: 'on', size: desktop } },
        },
        {
            name: 'mobile',
            use: { ...pixel, browserName: 'chromium', video: { mode: 'on', size: pixel.viewport } },
        },
        { name: "iphone", use: { ...iphone, browserName: "webkit", hasTouch: true, launchOptions: { args: [] }, video: { mode: "on", size: iphone.viewport } } },
    ],
});
