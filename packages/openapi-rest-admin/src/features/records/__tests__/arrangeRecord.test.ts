import { describe, expect, it } from 'vitest';
import type { RecordField, Schema } from '~/shared/api';
import { arrangeRecord } from '../arrangeRecord';

const schema: Schema = { type: 'object' };
const arrange = (record: Record<string, unknown>, hasHeading = true) =>
  arrangeRecord(record, Object.keys(record).map((name) => ({ name, schema: {} }) as RecordField), schema, 'name', hasHeading);
const names = (entries: { name: string }[]) => entries.map(({ name }) => name);

const issue = {
  id: 7,
  name: 'Broken',
  state: 'open',
  comments: 3,
  labels: ['bug'],
  locked: false,
  author: 'ann',
  body: 'It does not start',
  created_at: '2025-06-02T14:29:00Z',
  html_url: 'https://example.com/7',
  user: { id: 1, state: 'active' },
  closed_by: null,
};

describe('how a record is arranged', () => {
  it('puts every field in one place, and leaves out only what the title shows', () => {
    const { states, texts, groups, structures, empty } = arrange(issue);

    expect(names(states)).toEqual(['state']);
    expect(names(texts)).toEqual(['body']);
    expect(groups.map(({ title, entries }) => [title, names(entries)])).toEqual([
      ['properties', ['id', 'comments', 'labels', 'locked', 'author']],
      ['times', ['created_at']],
      ['addresses', ['html_url']],
    ]);
    expect(names(structures)).toEqual(['user']);
    expect(empty).toEqual(['closed_by']);
  });

  it('keeps the state among the fields where no title can show it', () => {
    const { states, groups } = arrange(issue, false);

    expect(states).toEqual([]);
    expect(names(groups[0].entries)).toContain('state');
  });

  it('looks inside the objects of a record that has hardly any fact of its own', () => {
    const { states, groups, structures } = arrange({ metadata: { namespace: 'shop', labels: { app: 'web' } }, status: { phase: 'Running', podIP: '192.0.2.1' } });

    expect(states.map(({ value }) => value)).toEqual(['Running']);
    expect(groups.map(({ title, entries }) => [title, names(entries)])).toEqual([
      [{ name: 'metadata' }, ['namespace']],
      [{ name: 'status' }, ['podIP']],
    ]);
    expect(structures.map(({ name, value }) => [name, value])).toEqual([['metadata', { labels: { app: 'web' } }]]);
  });
});
