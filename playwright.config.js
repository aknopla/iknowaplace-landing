// The browser tests. They run against tools/serve.py, which answers addresses
// as GitHub Pages does, with the site under /iknowaplace-landing/ as on the
// preview address: a link that only works at the root of a domain fails here.
'use strict';
const { defineConfig, devices } = require('@playwright/test');

const { PORT, ROOT_PORT, BASE, AT_ROOT } = require('./tests/support/servers.js');

// A server already on a port is never reused: it may be another checkout's,
// and the tests would then pass or fail on that checkout's files.
const server = (command, url) => ({ command, url, env: { SERVE_QUIET: '1' }, reuseExistingServer: false });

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
  webServer: [
    server(`python3 tools/serve.py ${PORT} /iknowaplace-landing/`, BASE),
    server(`python3 tools/serve.py ${ROOT_PORT}`, AT_ROOT),
  ],
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
});
