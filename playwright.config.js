
require('dotenv').config();

const { defineConfig, devices } = require('@playwright/test');

const testDatabaseUrl = process.env.TEST_DATABASE_URL;

if (!testDatabaseUrl) {
    throw new Error('TEST_DATABASE_URL is missing');
}

if (new URL(testDatabaseUrl).pathname !== '/corenest_test') {
    throw new Error('Playwright must use corenest_test');
}

module.exports = defineConfig({
    testDir: './tests/e2e',

    fullyParallel: false,

    forbidOnly: !!process.env.CI,

    retries: process.env.CI ? 1 : 0,

    workers: 1,

    timeout: 45000,

    expect: {
        timeout: 10000
    },

    reporter: [
        ['list'],
        ['html', {
            open: 'never',
            outputFolder: 'playwright-report'
        }],
        ['json', {
            outputFile: 'test-results/e2e-results.json'
        }]
    ],

    use: {
        baseURL: 'http://localhost:3100',
        headless: true,
        screenshot: 'only-on-failure',
        video: 'retain-on-failure',
        trace: 'retain-on-failure'
    },

    projects: [
        {
            name: 'chromium',
            use: {
                ...devices['Desktop Chrome']
            }
        }
    ],

    webServer: {
        command: 'node Backend/server.js',
        url: 'http://localhost:3100',
        reuseExistingServer: false,
        timeout: 60000,

        env: {
            DATABASE_URL: testDatabaseUrl,
            TEST_DATABASE_URL: testDatabaseUrl,
            SESSION_SECRET:
                'corenest-playwright-test-secret-2026',
            NODE_ENV: 'test',
            PORT: '3100'
        }
    }
});
