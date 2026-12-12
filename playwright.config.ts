import { defineConfig, devices } from '@playwright/test';

const site = new URL(process.env.SITE_URL || 'https://new.mmills.io');
if (!site.pathname.endsWith('/')) site.pathname += '/';

export default defineConfig({
    testDir: './e2e',
    timeout: 75_000,
    expect: { timeout: 45_000 },
    workers: 1,
    retries: process.env.CI ? 1 : 0,
    reporter: [['list'], ['html', { outputFolder: 'playwright-report', open: 'never' }]],
    use: {
        baseURL: site.href,
        navigationTimeout: 30_000,
        launchOptions: { args: ['--enable-unsafe-swiftshader'] },
    },
    projects: [
        { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
        { name: 'mobile', use: { ...devices['Pixel 7'], browserName: 'chromium', hasTouch: true, isMobile: true } },
    ],
});
