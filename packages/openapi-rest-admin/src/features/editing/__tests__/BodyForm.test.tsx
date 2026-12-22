import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import { answers, listOf, person, readPaths, resourceAt } from '~/shared/api/openapi/__tests__/sampleApi';
import { BodyForm } from '../BodyForm';
import { describeForm } from '../formSchema';

afterEach(cleanup);

function show(schema: object, initial?: unknown) {
  const requestBody = { content: { 'application/json': { schema: { type: 'object', ...schema } } } };
  const people = resourceAt(readPaths({ '/people': { get: listOf(person), post: { ...answers(person), requestBody } } }), '/people');
  const onSubmit = vi.fn();
  render(
    <BodyForm form={describeForm(people.operations.create!, people)} initial={initial} onChange={() => {}} onSubmit={onSubmit}>
      <button type="submit">Create</button>
    </BodyForm>,
  );
  return { user: userEvent.setup(), onSubmit, submit: () => userEvent.click(screen.getByRole('button', { name: 'Create' })) };
}

it('sends a chosen file', async () => {
  const { user, onSubmit, submit } = show({ properties: { photo: { type: 'string', format: 'binary' } }, required: ['photo'] });
  await submit();
  expect(onSubmit).not.toHaveBeenCalled();
  const photo = new File(['x'], 'ada.png');
  await user.upload(screen.getByLabelText('photo'), photo);
  await submit();
  expect(onSubmit.mock.lastCall![0].photo).toBe(photo);
});

it('does not send JSON that cannot be read', async () => {
  const { user, onSubmit, submit } = show({ properties: { meta: { type: 'object' } } });
  const field = screen.getByLabelText('meta');
  await user.click(field);
  await user.paste('{"a":');
  await submit();
  expect(onSubmit).not.toHaveBeenCalled();
  expect(screen.getAllByText('This is not valid JSON.')).toHaveLength(1);
  await user.paste('1}');
  await submit();
  expect(onSubmit).toHaveBeenLastCalledWith({ meta: { a: 1 } });
  expect(screen.queryByText('This is not valid JSON.')).toBeNull();
});

it('takes a number that is too long for a script [spec: requests/long-numbers-kept]', async () => {
  const id = '9223372000001089349';
  const number = { type: 'integer' };
  const schema = { properties: { id: number, name: { type: 'string' }, owner: { type: 'object', properties: { id: number } }, count: number } };
  const { onSubmit, submit } = show(schema, { id, name: 'Ada', owner: { id } });
  await submit();
  expect(onSubmit).toHaveBeenLastCalledWith({ id, name: 'Ada', owner: { id } });
  cleanup();

  const mistaken = show(schema, { id, count: 'many' });
  await mistaken.submit();
  expect(mistaken.onSubmit).not.toHaveBeenCalled();
});

it('sends null for an emptied field that may be null', async () => {
  const { user, onSubmit, submit } = show({ properties: { name: { type: ['string', 'null'] } }, required: ['name'] });
  await user.type(screen.getByLabelText('name'), 'Ada');
  await user.clear(screen.getByLabelText('name'));
  await submit();
  expect(onSubmit).toHaveBeenLastCalledWith({ name: null });
});

it('labels a yes or no, and the value of a chosen kind', async () => {
  const { user, onSubmit, submit } = show({ properties: { proxied: { type: 'boolean' }, ttl: { anyOf: [{ type: 'string' }, { type: 'number' }] } } });
  await user.selectOptions(screen.getByLabelText('proxied'), 'Yes');
  await user.selectOptions(screen.getByRole('combobox', { name: 'ttl' }), 'number');
  await user.type(screen.getByRole('spinbutton'), '5');
  await submit();
  expect(onSubmit).toHaveBeenLastCalledWith({ proxied: true, ttl: 5 });
});

it('takes an empty set of pairs for the choice that holds pairs', async () => {
  const problems = vi.spyOn(console, 'error');
  const { onSubmit, submit } = show({ properties: { labels: { anyOf: [{ type: 'string', enum: [''] }, { type: 'object', additionalProperties: { type: 'string' } }] } } }, { labels: {} });
  expect(screen.getByRole('button', { name: 'Add field' })).toBeTruthy();
  await submit();
  expect(onSubmit.mock.lastCall![0]).toEqual({ labels: {} });
  expect(problems).not.toHaveBeenCalled();
});
