import { defineConfig } from '@playwright/test';
import { tmpdir } from 'node:os';
import path from 'node:path';

const port = Number(process.env.CRYSTAL_TEST_PORT || 49373);
const baseURL = `http://127.0.0.1:${port}/crystalshine/`;

export default defineConfig({
  testDir: './tests',
  outputDir: path.join(tmpdir(), 'crystalshine-playwright'),
  use: {
    browserName: 'chromium',
    baseURL,
    locale: 'en-GB',
    launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }
  },
  webServer: {
    command: 'node scripts/serve.mjs --dist',
    env: { PORT: String(port) },
    url: baseURL,
    reuseExistingServer: false
  }
});
