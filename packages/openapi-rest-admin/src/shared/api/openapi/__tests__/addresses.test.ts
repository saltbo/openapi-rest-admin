import { expect, it } from 'vitest';
import { matchPath } from '../addresses';

it.each(['/cafés/a%2Fb/opening hours', '/caf%C3%A9s/a%2Fb/opening%20hours'])('an address is recognized as written and as a browser writes it: %s', (path) => {
  expect(matchPath('/cafés/{id}/opening hours', path)).toEqual({ id: 'a/b' });
});
