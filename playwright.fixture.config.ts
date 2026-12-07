import { defineConfig } from '@playwright/test';
import config from './playwright.config';

const baseline = process.env.REFACTOR_BASELINE === '1';
const port = baseline ? 3200 : 3100;
process.env.REFACTOR_FIXTURE = '1';

export default defineConfig({
  ...config,
  testMatch: baseline ? /(store|visual)\.spec\.ts/ : /.*\.spec\.ts/,
  workers: 1,
  outputDir: `.refactor/${baseline ? 'baseline' : 'refactored'}-test-results`,
  reporter: [['list'], ['json', { outputFile: `.refactor/${baseline ? 'baseline' : 'refactored'}-e2e.json` }]],
  use: { ...config.use, baseURL: `http://127.0.0.1:${port}` },
  projects: [
    ...config.projects!,
    { name: 'tablet', use: { viewport: { width: 768, height: 1024 }, hasTouch: true } },
  ],
  webServer: {
    command: `node tests/support/start-fixture-server.cjs${baseline ? ' --baseline' : ''}`,
    url: `http://127.0.0.1:${port}`,
    reuseExistingServer: false,
    timeout: 120000,
  },
});
