import { expect, it } from 'vitest';
import { secretsIn } from '../secretsIn';

it('finds values that are named like secrets, but not what is said about one, or was sent [spec: actions/answer-with-a-secret]', () => {
  const answer = {
    access_token: 'a',
    token_expires_in: '3600',
    token_scope: 'read',
    apiKey: { id: '1', value: 'b' },
    tokens: [{ token: 'c', name: 'ci' }],
    password: 'typed',
  };

  expect(secretsIn(answer, { password: 'typed' })).toEqual([
    { name: 'access_token', text: 'a' },
    { name: 'apiKey.value', text: 'b' },
    { name: 'tokens.0.token', text: 'c' },
  ]);
});
