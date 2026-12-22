import { defineConfig, devices } from '@playwright/test';

const target = process.env.E2E_BASE_URL;
const image = process.env.E2E_IMAGE;
const port = process.env.E2E_PORT ?? '4173';
const local = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: 'e2e',
  ...(target && { globalSetup: './e2e/deployed.ts' }),
  ...(image && { testMatch: 'console.spec.ts' }),
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  reporter: [['list'], ['junit', { outputFile: 'reports/e2e.xml' }]],
  use: { ...devices['Desktop Chrome'], baseURL: target ?? local, trace: 'retain-on-failure' },
  webServer: target || image
    ? undefined
    : {
        command: `pnpm --dir apps/site exec wrangler dev --ip 127.0.0.1 --port ${port} --inspector-port 0`,
        url: local,
        reuseExistingServer: false,
      },
});
