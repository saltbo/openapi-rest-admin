import type { GivenValue } from './valuesGivenOnce';
import { textsIn } from './valuesGivenOnce';

const SECRET = /secret|token|password|passphrase|credential|(private|api|access|signing)[_-]?key|jit_?config/i;
const ABOUT_A_SECRET = /(^|[_-])(ids?|type|url|uri|name|at|count|hint|prefix|last4|expir\w*|endpoint)$|(Id|Type|Url|Uri|Name|At|Hint|Prefix)$/;

export function secretsIn(answer: unknown, sent: unknown): GivenValue[] {
  const known = new Set(textsIn(sent).map(({ text }) => text));
  return textsIn(answer)
    .filter(({ at, text }) => {
      const name = at.findLast((part) => !/^\d+$/.test(part)) ?? '';
      return SECRET.test(name) && !ABOUT_A_SECRET.test(name) && !known.has(text);
    })
    .map(({ at, text }) => ({ name: at.join('.'), text }));
}
