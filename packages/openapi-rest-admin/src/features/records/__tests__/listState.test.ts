import { describe, expect, it } from 'vitest';
import type { SecurityScheme } from '~/shared/api';
import { readListState, writeListState } from '../listState';

const schemes: Record<string, SecurityScheme> = { key: { type: 'apiKey', in: 'query', parameter: 'api_key' } };
const read = (search: string) => readListState(new URLSearchParams(search));
const write = (search: string, changed: object) => decodeURIComponent(writeListState(new URLSearchParams(search), { ...read(search), ...changed }, schemes).toString());

describe('the address of a list', () => {
  it.each(['', 'search=ada&filter.status=new&filter.status=old&sort=-name&size=25&page=3', 'at=cus_10', 'next=/people?page=2'])('"%s" is read and written alike', (search) => {
    expect(write(search, {})).toBe(search);
  });

  it('keeps what belongs to others', () => {
    expect(write('related=x&page=2', { position: { page: 1 } })).toBe('related=x');
  });

  it('never holds a key that the link to the next page carries [spec: credentials/no-key-in-the-address]', () => {
    expect(write('', { position: { url: 'https://api.example.com/people?api_key=secret&cursor=x' } })).toBe('next=https://api.example.com/people?cursor=x');
    expect(write('', { position: { url: '/people?api%5Fkey=secret' } })).toBe('next=/people');
  });

  it('falls on the first page when its page is no number', () => {
    expect(read('page=x').position).toEqual({ page: 1 });
    expect(read('page=-2&size=7')).toMatchObject({ position: { page: 1 }, pageSize: 10 });
  });
});
