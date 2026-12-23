import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import type { Adapter } from '../../../adapter.d.ts';
import { answers, listOf } from '~/shared/api/openapi/__tests__/sampleApi';
import { useBrowser } from './browser';
import { serve, show } from './service';

useBrowser();

const nullable = (schema: object) => ({ ...schema, nullable: true });
const textOrNumber = { oneOf: [{ type: 'string' }, { type: 'integer' }] };
const kind = { oneOf: [{ type: 'string' }, { type: 'object', properties: { value: nullable({ type: 'string' }), rationale: { type: 'string' } } }] };
const issue = {
  type: 'object',
  properties: { number: { type: 'integer' }, title: { type: 'string' }, body: nullable({ type: 'string' }), state_reason: nullable({ type: 'string' }), assignee: nullable({ type: 'object' }), milestone: nullable({ type: 'object' }), issue_field_values: { type: 'array', items: { type: 'object' } }, type: nullable({ type: 'object' }), labels: { type: 'array', items: { type: 'object' } } },
};
const change = {
  type: 'object',
  properties: {
    title: nullable(textOrNumber),
    body: nullable({ type: 'string' }),
    assignee: nullable({ type: 'string' }),
    state: { type: 'string', enum: ['open', 'closed'] },
    state_reason: nullable({ type: 'string', enum: ['completed', 'not_planned', 'duplicate', 'reopened'] }),
    milestone: nullable(textOrNumber),
    labels: { type: 'array', items: { oneOf: [{ type: 'string' }, { type: 'object', properties: { id: { type: 'integer' }, name: { type: 'string' }, color: nullable({ type: 'string' }) } }] } },
    type: nullable(kind),
    issue_field_values: { type: 'array', items: { type: 'object', required: ['field_id', 'value'], properties: { field_id: { type: 'integer' }, value: { oneOf: [{ type: 'string' }, { type: 'number' }] } } } },
  },
};
const found = {
  id: 4871229301, number: 1, title: 'It does not open', body: null, state: 'open', state_reason: null, assignee: null, assignees: [], milestone: null, type: null, locked: false,
  labels: [{ id: 9120, node_id: 'LA_x', url: 'https://api.example.com/labels/bug', name: 'bug', color: 'd73a4a', default: true, description: null }],
};

function openIssue(record: object = found, body: object = change, method = 'patch') {
  const sent: unknown[] = [];
  const paths = { '/issues': { get: listOf(issue) }, '/issues/{number}': { get: answers(issue), [method]: { ...answers(issue), requestBody: { content: { 'application/json': { schema: body } } } } } };
  const hooks = {
    beforeRequest: async (request: Request) => {
      if (request.method !== 'GET') sent.push(await request.clone().json());
      return request;
    },
    afterResponse: async (_: Response, { path }: { path: string }) => Response.json(path === '/issues' ? [record] : record),
  };
  const { service } = serve('tracker', 1, { hooks }, [], {}, paths);
  return { page: show(service, '/r/issues/1'), user: userEvent.setup(), sent };
}

it('a record with null in a choice is filled in, and only the change is sent [spec: editing/null-in-a-choice]', async () => {
  const { page, user, sent } = openIssue();
  await user.click(await page.findByRole('button', { name: 'Edit' }));
  expect(await page.findByDisplayValue('It does not open')).toBeTruthy();
  expect((page.getByRole('combobox', { name: 'title' }) as HTMLSelectElement).selectedOptions[0].textContent).toBe('string');
  await user.click(page.getByRole('button', { name: 'Save changes' }));
  expect(await page.findByText(/Nothing has changed yet/)).toBeTruthy();

  await user.type(page.getByLabelText('body'), 'Yes');
  await user.click(page.getByRole('button', { name: 'Save changes' }));
  await vi.waitFor(() => expect(sent).toEqual([{ body: 'Yes' }]));
});

it('a list whose entries lack what the API takes is named, and does not stand in the way of a change [spec: editing/values-in-another-form]', async () => {
  const { page, user, sent } = openIssue({ ...found, issue_field_values: [{ issue_field_id: 1, issue_field_name: 'Priority', value: 'High' }] });
  await user.click(await page.findByRole('button', { name: 'Edit' }));
  expect((await page.findByRole('alert')).textContent).toContain('issue_field_values');
  await user.type(page.getByLabelText('body'), 'Yes');
  await user.click(page.getByRole('button', { name: 'Save changes' }));
  await vi.waitFor(() => expect(sent).toEqual([{ body: 'Yes' }]));
});

it('a value of a choice can be taken away [spec: editing/null-in-a-choice]', async () => {
  const { page, user, sent } = openIssue();
  await user.click(await page.findByRole('button', { name: 'Edit' }));
  await user.clear(await page.findByDisplayValue('It does not open'));
  await user.click(page.getByRole('button', { name: 'Save changes' }));
  await vi.waitFor(() => expect(sent).toEqual([{ title: null }]));
});

it('a record that is replaced keeps the null of a choice [spec: editing/null-in-a-choice]', async () => {
  const body = { type: 'object', required: ['milestone'], properties: { title: { type: 'string' }, milestone: nullable(textOrNumber) } };
  const { page, user, sent } = openIssue(found, body, 'put');
  await user.click(await page.findByRole('button', { name: 'Edit' }));
  await user.type(await page.findByDisplayValue('It does not open'), ' at all');
  await user.click(page.getByRole('button', { name: 'Save changes' }));
  await vi.waitFor(() => expect(sent).toEqual([{ title: 'It does not open at all', milestone: null }]));
});

const meta = { type: 'object', properties: { namespace: { type: 'string' }, name: { type: 'string' }, resourceVersion: { type: 'string' }, creationTimestamp: { type: 'string', format: 'date-time' } } };
const count = { type: 'object', properties: { replicas: { type: 'integer' } } };
const kindOf = (properties: object) => ({ type: 'object', properties: { apiVersion: { type: 'string' }, kind: { type: 'string' }, metadata: meta, ...properties } });
const [deployment, scale] = [kindOf({ spec: count, status: count }), kindOf({ spec: count, status: count })];
const DEPLOYMENTS = '/namespaces/{namespace}/deployments';
const rules: Adapter = {
  version: 1,
  defaults: { identifier: ['metadata', 'name'], fields: { hide: ['apiVersion', 'kind'], columns: [['metadata', 'namespace'], ['spec', 'replicas'], ['status', 'phase']], required: [['metadata', 'name']] } },
  resources: { [DEPLOYMENTS]: { actions: { scale: { operation: `PUT ${DEPLOYMENTS}/{name}/scale`, title: 'Scale' } } } },
};
const web = { apiVersion: 'apps/v1', kind: 'Deployment', metadata: { name: 'web', namespace: 'shop', resourceVersion: '7' }, spec: { replicas: 2 }, status: { replicas: 2 } };
const itsScale = { apiVersion: 'autoscaling/v1', kind: 'Scale', metadata: { name: 'web', namespace: 'shop', resourceVersion: '7', creationTimestamp: null }, spec: { replicas: 2 }, status: { replicas: 2 } };

function openCluster(at: string) {
  const sent: { address: string; body: unknown }[] = [];
  const option = (name: string) => ({ name, in: 'query', schema: { type: 'string' } });
  const taking = (schema: object, more: object = {}) => ({ ...answers(schema), requestBody: { content: { 'application/json': { schema } } }, ...more });
  const paths = {
    [DEPLOYMENTS]: { get: answers({ type: 'object', properties: { items: { type: 'array', items: deployment } } }), post: taking(deployment) },
    [`${DEPLOYMENTS}/{name}`]: { get: answers(deployment) },
    [`${DEPLOYMENTS}/{name}/scale`]: { get: answers(scale), put: taking(scale, { parameters: [option('pretty')] }) },
    [`${DEPLOYMENTS}/{name}/eviction`]: { post: taking({ type: 'object', properties: { reason: { type: 'string' } } }, { parameters: [option('dryRun'), option('pretty'), { ...option('grace'), required: true }] }) },
  };
  const hooks = {
    beforeRequest: async (request: Request) => {
      if (request.method !== 'GET') sent.push({ address: request.url.replace('https://cluster.example.com', ''), body: await request.clone().json() });
      return request;
    },
    afterResponse: async (_: Response, { path }: { path: string }) => Response.json(path === DEPLOYMENTS ? { items: [web] } : path.endsWith('/scale') ? itsScale : web),
  };
  const { service } = serve('cluster', 1, { hooks, adapter: rules }, [], {}, paths);
  return { page: show(service, at), user: userEvent.setup(), sent };
}

it('an action that replaces what can be read starts with what is there [spec: actions/starts-with-what-is-there]', async () => {
  const { page, user, sent } = openCluster('/r/namespaces/shop/deployments/web');
  await user.click(await page.findByRole('button', { name: 'Scale' }));
  const [replicas] = await page.findAllByLabelText('replicas');
  expect((replicas as HTMLInputElement).value).toBe('2');

  await user.clear(replicas);
  await user.type(replicas, '3');
  await user.click(page.getByRole('button', { name: 'Save changes' }));
  const { creationTimestamp: _, ...metadata } = itsScale.metadata;
  await vi.waitFor(() => expect(sent).toEqual([{ address: '/namespaces/shop/deployments/web/scale', body: { ...itsScale, metadata, spec: { replicas: 3 } } }]));
});

it('what an action seldom needs stays closed below what it is about [spec: actions/seldom-needed-options]', async () => {
  const { page, user, sent } = openCluster('/r/namespaces/shop/deployments/web');
  await user.click(await page.findByRole('button', { name: 'Eviction' }));
  const reason = await page.findByLabelText('reason');
  expect(page.getByLabelText(/grace/).compareDocumentPosition(reason)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  expect(page.queryByLabelText('dryRun')).toBeNull();

  await user.click(page.getByRole('button', { name: 'Options (2)' }));
  await user.type(await page.findByLabelText('dryRun'), 'All');
  await user.type(page.getByLabelText(/grace/), '30');
  await user.type(reason, 'old');
  await user.click(page.getByRole('button', { name: 'Run' }));
  await vi.waitFor(() => expect(sent).toEqual([{ address: '/namespaces/shop/deployments/web/eviction?dryRun=All&grace=30', body: { reason: 'old' } }]));
});

it('a new record asks for what the adapter says it needs [spec: adapters/fields-a-new-record-needs]', async () => {
  const { page, user, sent } = openCluster('/r/namespaces/shop/deployments?panel=new');
  const name = await page.findByLabelText('name');
  expect(name.compareDocumentPosition(page.getByLabelText('namespace'))).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  await user.click(page.getByRole('button', { name: 'Create' }));
  expect(await page.findByText('This field is required.')).toBeTruthy();
  expect(sent).toEqual([]);

  await user.type(name, 'api');
  await user.click(page.getByRole('button', { name: 'Create' }));
  await vi.waitFor(() => expect(sent).toEqual([{ address: '/namespaces/shop/deployments', body: { metadata: { name: 'api' } } }]));
});

it('a table has the columns that the adapter names inside of objects [spec: adapters/columns-inside-objects]', async () => {
  const { page } = openCluster('/r/namespaces/shop/deployments');
  expect(await page.findByRole('cell', { name: 'web' })).toBeTruthy();
  expect(page.getAllByRole('columnheader').map(({ textContent }) => textContent).slice(0, 3)).toEqual(['metadata.name', 'metadata.namespace', 'spec.replicas']);
  expect(page.getByRole('cell', { name: 'shop' })).toBeTruthy();
});

it('records with hardly any plain value show the telling ones inside their objects [spec: browsing/telling-values-inside-objects]', async () => {
  const state = { type: 'object', properties: { phase: { type: 'string' }, note: { type: 'string' } } };
  const paths = { '/pods': { get: listOf(kindOf({ status: state })) }, '/pods/{name}': { get: answers(kindOf({ status: state })) } };
  const pod = { metadata: { name: 'web-1', creationTimestamp: '2026-12-23T10:30:00Z' }, status: { phase: 'Running', note: 'odd' } };
  const adapter: Adapter = { version: 1, defaults: { identifier: ['metadata', 'name'], fields: { hide: ['apiVersion', 'kind'] } } };
  const { service } = serve('cluster', 1, { adapter, hooks: { afterResponse: async () => Response.json([pod]) } }, [], {}, paths);
  const page = show(service, '/r/pods');

  expect(await page.findByRole('cell', { name: 'Running' })).toBeTruthy();
  expect(page.getAllByRole('columnheader').map(({ textContent }) => textContent).slice(0, 3)).toEqual(['metadata.name', 'status.phase', 'metadata.creationTimestamp']);
});

it.each(['unixtime', 'unix-time'])('a moment in the format %s is shown as a time [spec: browsing/times-as-times]', async (format) => {
  const project = { type: 'object', properties: { id: { type: 'string' }, created_at: { type: 'integer', format } } };
  const { service } = serve('platform', 1, { hooks: { afterResponse: async () => Response.json([{ id: 'proj_1', created_at: 1798043601 }]) } }, [], {}, { '/projects': { get: listOf(project) } });
  const page = show(service, '/r/projects');

  expect((await page.findByRole('row', { name: /proj_1/ })).textContent).toContain('2026');
  expect(page.queryByText('1798043601')).toBeNull();
});
