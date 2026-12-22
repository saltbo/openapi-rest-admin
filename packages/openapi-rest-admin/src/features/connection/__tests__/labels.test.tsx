import { cleanup, render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, expect, it } from 'vitest';
import { type ApiOperation, ApiConnection, ApiProvider, type OpenedApi } from '~/shared/api';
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

afterEach(cleanup);

const labelledFields = (content: ReactNode) => {
  const { container } = render(<ApiProvider api={{ connection } as OpenedApi}>{content}</ApiProvider>);
  return [...container.querySelectorAll('form')].flatMap((form) =>
    [...form.querySelectorAll('label')].map((label) => ({ label: label.textContent, isInItsForm: form.contains(label.control) })),
  );
};

it('the label of each credential leads to its own field', () => {
  expect(labelledFields(<ConnectionSettings />)).toEqual([
    { label: 'X-First', isInItsForm: true },
    { label: 'X-Second', isInItsForm: true },
  ]);
});

it('the label of a required value leads to the field of its own list', () => {
  const fields = labelledFields(['/pets', '/orders'].map((path) => <ParameterForm key={path} operation={listOf(path)} onGiven={() => {}} />));
  expect(fields).toEqual([
    { label: 'status', isInItsForm: true },
    { label: 'status', isInItsForm: true },
  ]);
});
