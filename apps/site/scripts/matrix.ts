import { mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { readBaseline, writeBaseline } from './matrix/baseline.ts';
import { countsOf, describe } from './matrix/compare.ts';
import { measure } from './matrix/measure.ts';
import { chosenPresets, folderOf, presets, readAdapter } from './presets.ts';

const matrix = new URL('../matrix/', import.meta.url);
mkdirSync(matrix, { recursive: true });
for (const file of readdirSync(matrix)) {
  if (!presets.some(({ id }) => file === `${id}.json`)) rmSync(new URL(file, matrix));
}

const rows: Record<string, object> = {};
for (const { id } of chosenPresets()) {
  const measurement = await measure(readFileSync(new URL('openapi.json', folderOf(id)), 'utf8'), readAdapter(id));
  const baseline = readBaseline(id);
  const change = baseline ? describe(id, baseline, measurement) : `${id}: new`;
  if (change) console.log(change);
  writeBaseline(id, measurement);
  const { resources, identified, covered, operations } = countsOf(measurement);
  const reasons = Object.entries(Object.groupBy(Object.values(measurement.leftOut), (reason) => reason)).map(([reason, all]) => [reason, all!.length] as const);
  rows[id] = {
    version: measurement.version,
    resources,
    identified,
    covered: `${covered}/${operations}`,
    share: `${Math.floor((100 * covered) / operations)}%`,
    'left out': reasons.sort(([, a], [, b]) => b - a).map(([reason, count]) => `${reason} ${count}`).join(', '),
  };
}
console.table(rows);
