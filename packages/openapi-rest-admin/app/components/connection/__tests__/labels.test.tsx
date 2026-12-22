import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { ApiOperation } from '../../../lib/core/openapi';
import { ApiConnection } from '../../../lib/core/openapi-reset-client/src';
import { ConnectionSettings } from '../ConnectionSettings';
import { ParameterForm } from '../ParameterForm';

const listOf = (path: string): ApiOperation => ({
  method: 'GET',
  path,
  tags: [],
  parameters: [{ name: 'status', in: 'query', required: true, schema: { type: 'string' } }],
});

const connection = new ApiConnection(
  {
    serverChoices: [{ url: 'https://api.example.com', variables: {} }],
    securitySchemes: {
      first: { type: 'apiKey', in: 'header', parameter: 'X-First' },
      second: { type: 'apiKey', in: 'header', parameter: 'X-Second' },
    },
    operations: [],
  },
  { tokenFor: () => undefined },
);

let page: HTMLElement;
let root: Root;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('matchMedia', () => ({ matches: false, addListener: () => {}, removeListener: () => {} }));
  page = document.body.appendChild(document.createElement('main'));
  root = createRoot(page);
});

afterEach(async () => {
  await act(async () => root.unmount());
  page.remove();
  vi.unstubAllGlobals();
});

const labelledFields = async (content: ReactNode) => {
  await act(async () => root.render(content));
  return [...page.querySelectorAll('form')].flatMap((form) =>
    [...form.querySelectorAll('label')].map((label) => ({ label: label.textContent, isInItsForm: form.contains(label.control) })),
  );
};

it('the label of each credential leads to its own field', async () => {
  const fields = await labelledFields(<ConnectionSettings connection={connection} />);
  expect(fields.slice(1)).toEqual([
    { label: 'X-First', isInItsForm: true },
    { label: 'X-Second', isInItsForm: true },
  ]);
});

it('the label of a required value leads to the field of its own list', async () => {
  const fields = await labelledFields(
    ['/pets', '/orders'].map((path) => <ParameterForm key={path} connection={connection} operation={listOf(path)} onGiven={() => {}} />),
  );
  expect(fields).toEqual([
    { label: 'status', isInItsForm: true },
    { label: 'status', isInItsForm: true },
  ]);
});
