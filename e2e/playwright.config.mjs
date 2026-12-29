import { fileURLToPath } from 'node:url';

import { defineConfig } from '@playwright/test';

import { isolatedEnv } from './test-env.mjs';

const port = '3675';
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: '.',
  timeout: 45_000,
  use: { baseURL, browserName: 'chromium', trace: 'retain-on-failure' },
  webServer: {
    cwd: fileURLToPath(new URL('../', import.meta.url)),
    command: `node node_modules/next/dist/bin/next dev --hostname 127.0.0.1 --port ${port}`,
    url: `${baseURL}/login`,
    reuseExistingServer: false,
    env: { ...isolatedEnv, PORT: port, SOLO_WEB_LOCAL_DEMO: 'true', NEXT_TELEMETRY_DISABLED: '1' },
  },
});
