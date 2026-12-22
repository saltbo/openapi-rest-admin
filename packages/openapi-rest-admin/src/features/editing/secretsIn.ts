import { namesSecret } from '~/shared/lib/secrets';
import type { GivenValue } from './valuesGivenOnce';
import { textsIn } from './valuesGivenOnce';

const SAYS_NOTHING = /^(value|key|text|data|plaintext|content)$/i;

export function secretsIn(answer: unknown, sent: unknown): GivenValue[] {
  const known = new Set(textsIn(sent).map(({ text }) => text));
  return textsIn(answer)
    .filter(({ at, text }) => {
      const names = at.filter((part) => !/^\d+$/.test(part));
      const name = names.findLast((part) => !SAYS_NOTHING.test(part)) ?? '';
      return namesSecret(name) && !known.has(text);
    })
    .map(({ at, text }) => ({ name: at.join('.'), text }));
}
