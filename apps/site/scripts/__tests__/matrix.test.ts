import { readFileSync } from 'node:fs';
import { beforeAll, describe as group, expect, it } from 'vitest';
import { readBaseline } from '../matrix/baseline.ts';
import { describe } from '../matrix/compare.ts';
import { type Measurement, measure } from '../matrix/measure.ts';
import { folderOf, presets, readAdapter } from '../presets.ts';

group.each(presets)('$id', ({ id }) => {
  let found: Measurement;
  let problem: Error | undefined;
  beforeAll(async () => {
    const document = readFileSync(new URL('openapi.json', folderOf(id)), 'utf8');
    await measure(document, readAdapter(id)).then(
      (measurement) => (found = measurement),
      (error) => (problem = error),
    );
  });

  it('is read as the matrix says', () => {
    if (problem) return expect.fail(`The admin no longer opens ${id}: every resource is lost.\n\n${problem.message}`);
    const baseline = readBaseline(id);
    if (!baseline) return expect.fail(`The matrix does not have ${id}. Add it with: pnpm matrix ${id}`);

    const change = describe(id, baseline, found);

    if (change) expect.fail(`The admin reads this document differently than the matrix says.\n\n${change}\n\nFix what got worse. When the change is intended, accept it with: pnpm matrix ${id}`);
  });
});
