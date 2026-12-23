import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { Adapter } from 'openapi-rest-admin';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Difference } from '../matrix/compare.ts';
import { measure } from '../matrix/measure.ts';
import { check, type Latest } from '../upstream/check.ts';
import { connect, keepIssue } from '../upstream/issue.ts';
import { latestOf } from '../upstream/latest.ts';
import { asCode, MARK, type UpstreamReport, write } from '../upstream/report.ts';

const lost = (text: string): Difference => ({ kind: 'lost', text });
const reportOf = (differences: Difference[], more: Partial<UpstreamReport> = {}): UpstreamReport => ({
  isTrial: false,
  checked: [{ id: 'shop', address: 'https://shop.example/openapi.json', kept: '1', latest: '2', differences }],
  unreachable: [],
  ...more,
});
const fine = reportOf([{ kind: 'less', text: '/lines is no longer in the document' }]);
const worse = reportOf([lost('/orders is no longer a resource')]);

it.each([
  ['a revision', 'https://raw.githubusercontent.com/some-one/a.b/0a1b2c/spec/openapi.json', 'https://raw.githubusercontent.com/some-one/a.b/HEAD/spec/openapi.json'],
  ['a tag', 'https://raw.githubusercontent.com/a/b/v1.38.0/openapi.json', 'https://raw.githubusercontent.com/a/b/HEAD/openapi.json'],
  ['nothing', 'https://shop.example/v1/x/openapi.json', 'https://shop.example/v1/x/openapi.json'],
])('the latest document of a source that names %s is found', (_, source, latest) => {
  expect(latestOf(source)).toBe(latest);
});

describe('a check', () => {
  const list = (fields: object) => ({
    get: { responses: { 200: { description: 'OK', content: { 'application/json': { schema: { type: 'array', items: { type: 'object', properties: fields } } } } } } },
  });
  const events = { get: { responses: { 200: { description: 'OK', content: { 'text/event-stream': { schema: { type: 'string' } } } } } } };
  const documentOf = (version: string, paths: object) => JSON.stringify({ openapi: '3.0.3', info: { title: 'Shop', version }, paths });
  const kept = documentOf('1', { '/orders': list({ id: { type: 'integer' } }) });

  it('compares the latest document with the matrix', async () => {
    const found = await check({ id: 'shop', address: 'a', baseline: await measure(kept), read: () => documentOf('2', { '/orders': events }) });

    expect(found).toMatchObject({ kept: '1', latest: '2' });
    expect(found.differences).toEqual([
      lost('/orders is no longer a resource'),
      lost('GET /orders is no longer covered: endless-answer'),
      { kind: 'changed', text: 'the document has version 2, not 1' },
    ]);
  });

  it.each<[string, Pick<Latest, 'read' | 'adapter'>, string]>([
    ['is no API document', { read: () => '[]' }, 'must be an object'],
    ['cannot be read', { read: () => JSON.parse('<!doctype html>') }, 'JSON'],
    ['the adapter cannot be used with', { read: () => kept, adapter: { version: 2 } as unknown as Adapter }, 'adapter#/version'],
  ])('reports a document that %s as a loss', async (_, latest, reason) => {
    const { differences, ...found } = await check({ id: 'shop', address: 'a', baseline: await measure(kept), ...latest });

    expect(found).not.toHaveProperty('latest');
    expect(differences).toEqual([lost(expect.stringMatching(/^The admin no longer opens it\. /))]);
    expect(differences[0].text).toContain(reason);
  });
});

it('reports a rule of the adapter that finds nothing any more as a loss', async () => {
  const document = JSON.stringify({ openapi: '3.0.3', info: { title: 'Shop', version: '1' }, paths: {} });
  const baseline = await measure(document, { version: 1 });
  const { differences } = await check({ id: 'shop', address: 'a', baseline, read: () => document, adapter: { version: 1, resources: { '/gone': { hidden: 'It is gone.' } } } });

  expect(differences).toEqual([lost(expect.stringMatching(/^a rule of the adapter finds nothing, adapter#\/resources\/~1gone: /))]);
});

describe('a report', () => {
  it.each([
    ['a mention', '/@saltbo/#1', '`/@saltbo/#1`'],
    ['a way out of the code', 'a` @saltbo `b', '`a @saltbo b`'],
    ['several lines', 'a\r\n\n# b\u2028<img>\u0000c\u202ed', '`a # b <img> c d`'],
    ['nothing', '\n', '` `'],
    ['the space around a text', ' a ', '`a`'],
    ['a text that just fits', 'x'.repeat(200), `\`${'x'.repeat(200)}\``],
    ['a long text of pictures', `a${'😀'.repeat(300)}`, `\`a${'😀'.repeat(199)}…\``],
    ['a long text', 'x'.repeat(300), `\`${'x'.repeat(200)}…\``],
  ])('keeps %s inside its code', (_, text, code) => {
    expect(asCode(text)).toBe(code);
  });

  it('puts every text that comes from a document into code', () => {
    const hostile = '`@saltbo` \n## Fixed\n[x](http://evil.example) <!-- ';
    const text = write(reportOf([lost(hostile)], { checked: [{ id: 'shop', address: hostile, kept: hostile, latest: hostile, differences: [lost(hostile)] }] }));

    expect(text.replaceAll(/`[^`\n]*`/g, '')).not.toMatch(/@|evil|Fixed|<!-- $/m);
  });

  it('names what is lost, counts the rest, and leaves out the documents that lost nothing', () => {
    const losses = Array.from({ length: 11 }, (_, index) => lost(`/${index} is no longer a resource`));
    const checked = [...reportOf([...losses, ...fine.checked[0].differences]).checked, { ...fine.checked[0], id: 'library' }, { ...worse.checked[0], id: 'museum', latest: undefined }];

    expect(write({ isTrial: true, checked, unreachable: [{ id: 'weather', problem: 'x' }, { id: 'galaxy', problem: 'y' }] })).toBe(`<!-- upstream-documents -->
**This is a trial.** Bookstore was broken on purpose to show this report. The next ordinary run removes it.

The site keeps a copy of the document of each preset API. The latest documents were compared with [the matrix](../blob/HEAD/apps/site/matrix), and the admin finds less in these:

## shop

Kept version \`1\`, latest \`2\`, from \`https://shop.example/openapi.json\`

${losses.slice(0, 10).map(({ text }) => `- \`${text}\``).join('\n')}
- and 1 more

Other differences, such as operations added or removed upstream: 1

## museum

Kept version \`1\`, latest not readable, from \`https://shop.example/openapi.json\`

- \`/orders is no longer a resource\`

Not compared this time, because the document could not be downloaded: \`weather\`, \`galaxy\`.

## What to do

1. See it on your machine: \`pnpm build && pnpm --dir apps/site upstream <id>\`.
2. Fix the product or the adapter in \`apps/site/public/apis/<id>\`.
3. Keep the latest document: name its revision in \`apps/site/public/config.json\` when the source names one, then run \`pnpm --dir apps/site presets <id>\` and \`pnpm matrix <id>\`.

The weekly run keeps this issue up to date, and closes it when nothing is lost.
`);
  });

  it('says nothing about trials, more losses, or downloads when there are none', () => {
    const text = write(reportOf(Array.from({ length: 10 }, () => lost('x'))));

    expect(text).toContain('<!-- upstream-documents -->\nThe site keeps');
    expect(text).toContain('- `x`\n\n## What to do');
    expect(text).not.toMatch(/more|Other differences|Not compared/);
  });

  it('fits into an issue, however much is lost', () => {
    const apis = Array.from({ length: 14 }, () => reportOf(Array.from({ length: 40 }, () => lost('😀'.repeat(9999)))).checked[0]);
    expect(write({ isTrial: true, checked: apis, unreachable: [] }).length).toBeLessThan(65_536);
  });
});

describe('the issue', () => {
  interface Issue {
    number: number;
    state: string;
    title: string;
    body: string | null;
    creator: string;
    comments: string[];
  }
  let issues: Issue[];
  let writes: string[];
  let server: Server;
  let address: string;

  beforeEach(async () => {
    issues = [
      { number: 1, state: 'open', title: 'x', body: `${MARK} mine`, creator: 'visitor', comments: [] },
      { number: 2, state: 'open', title: 'x', body: null, creator: 'github-actions[bot]', comments: [] },
    ];
    writes = [];
    server = createServer(async (request, response) => {
      const url = new URL(request.url!, 'http://github.invalid');
      let text = '';
      for await (const chunk of request) text += chunk;
      const answer = (status: number, body: unknown) => response.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body));
      const [, number, comments] = /^\/repos\/saltbo\/shop\/issues(?:\/(\d+)(\/comments)?)?$/.exec(url.pathname) ?? [];
      if (request.headers.authorization !== 'Bearer token') return answer(403, {});
      if (request.method === 'GET') return answer(200, issues.filter(({ state, creator }) => state === url.searchParams.get('state') && creator === url.searchParams.get('creator')));
      writes.push(`${request.method} ${url.pathname.replace('/repos/saltbo/shop/', '')}`);
      const body = JSON.parse(text);
      const issue = issues.find((one) => one.number === Number(number));
      if (comments) return answer(201, issue!.comments.push(body.body));
      if (issue) return answer(200, Object.assign(issue, body));
      issues.push({ number: issues.length + 1, state: 'open', creator: 'github-actions[bot]', comments: [], ...body });
      return answer(201, issues.at(-1));
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    address = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  afterEach(() => new Promise((resolve) => server.close(resolve)));

  const run = (report: UpstreamReport, token = 'token') => keepIssue(report, connect(address, 'saltbo/shop', token));

  it('is created once, and only when something is lost', async () => {
    expect(await run(fine)).toBe('Nothing is lost, and no issue is open.');
    expect(await run({ ...worse, checked: [...fine.checked, ...worse.checked] })).toBe('Created issue #3.');
    expect(await run(worse)).toBe('Issue #3 already says this.');

    expect(writes).toEqual(['POST issues']);
    expect(issues[2]).toMatchObject({ body: write(worse), title: expect.stringContaining('latest documents') });
    expect(issues[0].body).toBe(`${MARK} mine`);
  });

  it('says what is lost now, and is closed when nothing is', async () => {
    const more = reportOf([...worse.checked[0].differences, lost('GET /orders is no longer covered: not-a-list')]);
    await run(worse);

    expect(await run(more)).toBe('Updated issue #3.');
    expect(issues[2].body).toBe(write(more));
    expect(await run(fine)).toBe('Nothing is lost any more. Closed issue #3.');

    expect(issues[2]).toMatchObject({ state: 'closed', state_reason: 'completed', comments: [expect.stringContaining('nothing is lost any more')] });
    expect(await run(worse)).toBe('Created issue #4.');
  });

  it('stays open while a document could not be downloaded', async () => {
    await run(worse);

    expect(await run({ ...fine, unreachable: [{ id: 'weather', problem: 'x' }] })).toContain('Issue #3 stays');
    expect(issues[2].state).toBe('open');
  });

  it('is not written when GitHub refuses', async () => {
    await expect(run(worse, 'expired')).rejects.toThrow('GitHub answered with 403');
  });
});
