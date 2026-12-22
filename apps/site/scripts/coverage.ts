import { writeFileSync } from 'node:fs';
import type { Coverage } from '../src/shared/config/presets.ts';
import { readBaseline } from './matrix/baseline.ts';
import { countsOf } from './matrix/compare.ts';
import { presets } from './presets.ts';

const coverage = Object.fromEntries(
  presets.map(({ id }): [string, Coverage] => {
    const measurement = readBaseline(id);
    if (!measurement) throw new Error(`The matrix does not have ${id}. Run pnpm matrix ${id}.`);
    const { resources, operations, covered } = countsOf(measurement);
    return [id, { version: measurement.version, resources, operations, covered, isAdapted: measurement.isAdapted }];
  }),
);
writeFileSync(new URL('../dist/coverage.json', import.meta.url), JSON.stringify(coverage));
