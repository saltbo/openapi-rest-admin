import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import type { Preset } from '../src/shared/config/presets.ts';
import { readBaseline } from './matrix/baseline.ts';
import { chosenPresets, folderOf, isOurs, presets, readAdapter } from './presets.ts';
import { download, keptCopy } from './source.ts';
import { check } from './upstream/check.ts';
import { latestOf } from './upstream/latest.ts';
import { lossesOf, type UpstreamReport, write } from './upstream/report.ts';

const BROKEN_IN_A_TRIAL = 'bookstore';
const reports = new URL('../reports/', import.meta.url);
const report: UpstreamReport = { isTrial: process.env.TRIAL === 'true', checked: [], unreachable: [] };

const compared = (preset: Preset, address: string, read: () => string) =>
  check({ id: preset.id, address, baseline: readBaseline(preset.id)!, adapter: readAdapter(preset.id), read });

if (report.isTrial) {
  const { components, ...broken } = JSON.parse(readFileSync(new URL('openapi.json', folderOf(BROKEN_IN_A_TRIAL)), 'utf8'));
  report.checked.push(await compared(presets.find(({ id }) => id === BROKEN_IN_A_TRIAL)!, 'a copy without its schemas', () => JSON.stringify(broken)));
}

const downloads = chosenPresets().filter((preset) => !isOurs(preset)).map((preset) => {
  const address = latestOf(preset.source);
  return { preset, address, text: download(address).then((text) => ({ text }), (error: Error) => ({ problem: error.message })) };
});
for (const { preset, address, text } of downloads) {
  const answer = await text;
  if ('problem' in answer) report.unreachable.push({ id: preset.id, problem: answer.problem });
  else report.checked.push(await compared(preset, address, () => keptCopy(answer.text, { source: address })));
}

mkdirSync(reports, { recursive: true });
writeFileSync(new URL('upstream.json', reports), JSON.stringify(report, null, 1));
writeFileSync(new URL('upstream.md', reports), report.checked.some((api) => lossesOf(api).length > 0) ? write(report) : 'Nothing is lost in the latest documents.\n');
for (const api of report.checked) console.log(`${api.id}: ${lossesOf(api).length} lost, ${api.differences.length - lossesOf(api).length} other differences`);
for (const { id } of report.unreachable) console.log(`${id}: could not be downloaded`);
console.log('What was lost is in apps/site/reports/upstream.md, and every difference in upstream.json beside it.');
if (report.unreachable.length > 0) process.exitCode = 1;
