import { describe, expect, it } from 'vitest';
import { answers, readPaths, resourceAt } from '~/shared/api/openapi/__tests__/sampleApi';
import { valuesGivenOnce } from '../valuesGivenOnce';

const key = { type: 'object', properties: { id: { type: 'string' }, name: { type: 'string' }, owner: { type: 'object', properties: { name: { type: 'string' } } } } };
const list = answers({ type: 'object', properties: { data: { type: 'array', items: key } } });
const keys = resourceAt(readPaths({ '/keys': { get: list } }), '/keys');
const enveloped = resourceAt(readPaths({ '/keys': { get: list }, '/keys/{id}': { get: answers({ type: 'object', properties: { key } }) } }), '/keys');

describe('what an API gives only when a record is added [spec: editing/given-only-once]', () => {
  it('is what the record holds no more, or holds differently, when it is read again', () => {
    const answer = { id: 'k1', name: 'ci', secret: 'whole', token: 'abcdef', codes: ['one', 'two'], owner: { name: 'ada', pin: '12' }, uses: 0 };
    const again = { id: 'k1', name: 'ci', secret: null, token: 'ab****', owner: { name: 'ada' } };

    expect(valuesGivenOnce(keys, { sent: {}, answer, readAgain: { answer: again } })).toEqual([
      { name: 'secret', text: 'whole' },
      { name: 'token', text: 'abcdef' },
      { name: 'codes', text: 'one\ntwo' },
      { name: 'owner.pin', text: '12' },
    ]);
  });

  it('is nothing when the record shows all of it', () => {
    const answer = { id: 'k1', tags: ['a'], owner: { name: 'ada' } };
    expect(valuesGivenOnce(keys, { sent: {}, answer, readAgain: { answer: { ...answer } } })).toEqual([]);
    expect(valuesGivenOnce(keys, { sent: {}, answer: undefined })).toEqual([]);
  });

  it('is only what stands in the record or nowhere later, however each answer wraps it', () => {
    const answer = { id: 'k1', secret: 'whole', message: 'Created' };
    const wrapped = { message: 'Created', key: answer };

    expect(valuesGivenOnce(enveloped, { sent: {}, answer: wrapped, readAgain: { answer: { message: 'Found', key: { id: 'k1', message: 'Created' } } } })).toEqual([{ name: 'key.secret', text: 'whole' }]);
    expect(valuesGivenOnce(enveloped, { sent: {}, answer, readAgain: { answer: { key: { id: 'k1', message: 'Created' } } } })).toEqual([{ name: 'secret', text: 'whole' }]);
  });

  it('leaves out what the person entered, and times', () => {
    const answer = { key: { id: 'k1', password: 'typed', createdAt: '2026-12-01T09:00:00Z', secret: 'whole' } };
    expect(valuesGivenOnce(enveloped, { sent: { password: 'typed' }, answer, readAgain: { answer: { key: { id: 'k1' } } } })).toEqual([{ name: 'key.secret', text: 'whole' }]);
  });

  it('is what the document does not describe when no operation reads the record', () => {
    const answer = { data: { id: 'k1', name: 'ci', owner: { name: 'ada', pin: '12' } }, secret: 'whole' };
    expect(valuesGivenOnce(keys, { sent: {}, answer })).toEqual([
      { name: 'data.owner.pin', text: '12' },
      { name: 'secret', text: 'whole' },
    ]);
  });

  it('is everything when the record cannot be read again', () => {
    expect(valuesGivenOnce(keys, { sent: {}, answer: { id: 'k1' }, readAgain: { answer: undefined } })).toEqual([{ name: 'id', text: 'k1' }]);
  });
});
