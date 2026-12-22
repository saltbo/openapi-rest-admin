import { expect, it } from 'vitest';
import { isFieldEmpty, readFieldText } from '../value-field';

it('blank lines among several values are not values', () => {
  expect(readFieldText({ type: 'array', items: {} }, ['a', ' ', ''])).toEqual(['a']);
  expect(isFieldEmpty(['', ''])).toBe(true);
});
