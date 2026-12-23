import { describe, expect, it } from 'vitest';
import type { Schema } from '~/shared/api';
import { isQuantity, kindOf } from '../valueKind';

describe('what a value is', () => {
  it.each<[string, string, unknown, Schema]>([
    ['empty', 'name', '', {}],
    ['empty', 'tags', [], {}],
    ['state', 'status.phase', 'Running', { type: 'string' }],
    ['choice', 'visibility', 'public', { enum: ['public', 'private'] }],
    ['text', 'object', 'balance', { enum: ['balance'] }],
    ['yes-no', 'locked', false, {}],
    ['time', 'created', 1_765_934_800, { type: 'integer', format: 'unix-time' }],
    ['number', 'created', 1_765_934_800, { type: 'integer' }],
    ['time', 'created_at', '2025-06-02T14:29:00Z', { type: 'string' }],
    ['text', 'created_at', 'soon', { type: 'string', format: 'date-time' }],
    ['identifier', 'node_id', 'node-4', { type: 'string' }],
    ['identifier', 'id', 42, { type: 'integer' }],
    ['text', 'paid', 'grid', { type: 'string' }],
    ['link', 'html_url', 'https://example.com/a', {}],
    ['email', 'email', 'a@example.com', { format: 'email' }],
    ['prose', 'description', 'Two words', {}],
    ['text', 'name', 'Two words', {}],
  ])('is %s for %s: %j', (kind, name, value, schema) => {
    expect(kindOf(name, value, schema)).toBe(kind);
  });

  it('aligns amounts as quantities, but not identifiers, times, or numbered choices', () => {
    expect(isQuantity('amount', { type: 'integer' })).toBe(true);
    expect(isQuantity('id', { type: 'integer' })).toBe(false);
    expect(isQuantity('created', { type: 'integer', format: 'unix-time' })).toBe(false);
    expect(isQuantity('level', { type: 'integer', enum: [1, 2] })).toBe(false);
  });
});
