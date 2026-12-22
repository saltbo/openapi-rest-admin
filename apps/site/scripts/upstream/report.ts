import type { Difference } from '../matrix/compare.ts';

export interface CheckedApi {
  id: string;
  address: string;
  kept: string;
  latest?: string;
  differences: Difference[];
}

export interface UpstreamReport {
  isTrial: boolean;
  checked: CheckedApi[];
  unreachable: { id: string; problem: string }[];
}

export const TITLE = 'The admin reads the latest documents of some preset APIs worse than the kept ones';
export const MARK = '<!-- upstream-documents -->';
const SHOWN = 10;
const LONGEST = 200;

export function asCode(text: string): string {
  const characters = [...text.replace(/[\p{C}\p{Z}`]+/gu, ' ').trim()];
  return `\`${characters.slice(0, LONGEST).join('') || ' '}${characters.length > LONGEST ? '…' : ''}\``;
}

export const lossesOf = ({ differences }: CheckedApi) => differences.filter(({ kind }) => kind === 'lost');

export function write({ isTrial, checked, unreachable }: UpstreamReport): string {
  const worse = checked.filter((api) => lossesOf(api).length > 0);
  return [
    MARK,
    ...(isTrial ? ['**This is a trial.** Bookstore was broken on purpose to show this report. The next ordinary run removes it.', ''] : []),
    'The site keeps a copy of the document of each preset API. The latest documents were compared with [the matrix](../blob/HEAD/apps/site/matrix), and the admin finds less in these:',
    ...worse.flatMap(section),
    '',
    ...(unreachable.length > 0 ? [`Not compared this time, because the document could not be downloaded: ${unreachable.map(({ id }) => asCode(id)).join(', ')}.`, ''] : []),
    '## What to do',
    '',
    '1. See it on your machine: `pnpm build && pnpm --dir apps/site upstream <id>`.',
    '2. Fix the product or the adapter in `apps/site/public/apis/<id>`.',
    '3. Keep the latest document: name its revision in `apps/site/public/config.json` when the source names one, then run `pnpm --dir apps/site presets <id>` and `pnpm matrix <id>`.',
    '',
    'The weekly run keeps this issue up to date, and closes it when nothing is lost.',
    '',
  ].join('\n');
}

function section(api: CheckedApi): string[] {
  const losses = lossesOf(api);
  const others = api.differences.length - losses.length;
  return [
    '',
    `## ${api.id}`,
    '',
    `Kept version ${asCode(api.kept)}, latest ${api.latest === undefined ? 'not readable' : asCode(api.latest)}, from ${asCode(api.address)}`,
    '',
    ...losses.slice(0, SHOWN).map(({ text }) => `- ${asCode(text)}`),
    ...(losses.length > SHOWN ? [`- and ${losses.length - SHOWN} more`] : []),
    ...(others > 0 ? ['', `Other differences, such as operations added or removed upstream: ${others}`] : []),
  ];
}
