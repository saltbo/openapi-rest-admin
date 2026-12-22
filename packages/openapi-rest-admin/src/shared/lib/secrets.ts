const SECRET = /secret|token|password|passphrase|credential|(private|api|access|signing)[_-]?key|jit_?config/i;
const PASSWORD = /password|passphrase/i;
const ABOUT_A_SECRET = /(^|[_-])(ids?|type|url|uri|name|at|count|hint|prefix|last4|expir\w*|endpoint|in|scopes?)$|(Id|Type|Url|Uri|Name|At|Hint|Prefix)$/;

export const namesSecret = (name: string): boolean => SECRET.test(name) && !ABOUT_A_SECRET.test(name);

export const namesPassword = (name: string): boolean => PASSWORD.test(name) && !ABOUT_A_SECRET.test(name);
