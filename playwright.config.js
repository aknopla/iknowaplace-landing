// The browser tests. They run against tools/serve.py, which answers addresses
// as GitHub Pages does, with the site under /iknowaplace-landing/ as on the
// preview address: a link that only works at the root of a domain fails here.
'use strict';
const { defineConfig, devices } = require('@playwright/test');

const PORT = 8377;
const BASE = `http://127.0.0.1:${PORT}/iknowaplace-landing/`;

module.exports = defineConfig({
  testDir: 'tests',
  testMatch: '*.spec.js',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  use: {
    baseURL: BASE,
    trace: 'retain-on-failure',
  },
  webServer: {
    command: `python3 tools/serve.py ${PORT} /iknowaplace-landing/`,
    url: BASE,
    env: { SERVE_QUIET: '1' },
    reuseExistingServer: !process.env.CI,
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
});
