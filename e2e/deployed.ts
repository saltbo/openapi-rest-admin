import { execFileSync } from 'node:child_process';
import { expect } from '@playwright/test';

const IN_A_ROW = 20;

export default async function waitUntilServed(): Promise<void> {
  const site = process.env.E2E_BASE_URL!;
  const commit = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
  let served = 0;
  await expect
    .poll(
      async () => {
        const version = await fetch(new URL('/version.txt', site), { headers: { connection: 'close' } }).then(
          async (response) => (response.ok ? (await response.text()).trim() : `status ${response.status}`),
          (error: Error) => `no answer, ${error.message}`,
        );
        served = version === commit ? served + 1 : 0;
        return `${version}, ${Math.min(served, IN_A_ROW)} times in a row`;
      },
      { message: `${site} does not serve this commit every time`, timeout: 180_000, intervals: [500] },
    )
    .toBe(`${commit}, ${IN_A_ROW} times in a row`);
}
