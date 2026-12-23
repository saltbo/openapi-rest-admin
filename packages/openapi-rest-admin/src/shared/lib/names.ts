export function titleOf(name: string): string {
  const words = name
    .replace(/\.(json|xml)$/i, '')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .split(/[\s_\-.:]+/)
    .filter(Boolean)
    .join(' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export const titleOfTag = (tag: string): string => (/^[a-z]\S*$|^[^A-Z]*$/.test(tag) ? titleOf(tag) : tag);

const ABBREVIATIONS = new Set(
  'id uid uuid guid url uri ip ipv4 ipv6 cidr api http https html css json xml yaml csv pdf svg ssh ssl tls dns ttl tcp udp cdn vpc vm os cpu gpu ram ssd sha md5 utc vat sms mms iban bic cvc sku ean isbn sql sso mfa acl ui sla sdk'.split(' '),
);
const SPELLED: Record<string, string> = { ipv4: 'IPv4', ipv6: 'IPv6', github: 'GitHub', oauth: 'OAuth' };
const ACRONYM = /^[A-Z]{2,}s?$/;
const PLAIN_NAME = /^[$@_]?[A-Za-z][\w$.-]*$/;

export function readableName(name: string): string {
  if (!PLAIN_NAME.test(name)) return name;
  const words = name
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z](?!s(?![a-z]))[a-z])/g, '$1 $2')
    .split(/[\s_\-.$@]+/)
    .filter(Boolean)
    .map((word) => (/[a-z]{2}/.test(name) && ACRONYM.test(word) ? word : readableWord(word)))
    .join(' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function readableWord(word: string): string {
  const lower = word.toLowerCase();
  if (SPELLED[lower]) return SPELLED[lower];
  if (ABBREVIATIONS.has(lower)) return lower.toUpperCase();
  if (lower.endsWith('s') && ABBREVIATIONS.has(lower.slice(0, -1))) return `${lower.slice(0, -1).toUpperCase()}s`;
  return lower;
}
