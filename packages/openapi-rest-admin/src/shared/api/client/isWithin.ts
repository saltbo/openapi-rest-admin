const MOST_ENCODINGS = 5;

export function isWithin(address: string, base: string): boolean {
  if (!URL.canParse(address)) return false;
  const target = new URL(address);
  const outer = new URL(base);
  const root = outer.pathname.replace(/\/+$/, '');
  if (target.origin !== outer.origin || target.username || target.password) return false;
  if (root === '') return true;
  return (target.pathname === root || target.pathname.startsWith(`${root}/`)) && !leavesWhenDecoded(target.pathname);
}

function leavesWhenDecoded(pathname: string): boolean {
  let path = pathname;
  for (let round = 0; round < MOST_ENCODINGS; round += 1) {
    if (path.split(/[/\\]/).some((segment) => /^\.\.(;|$)/.test(segment))) return true;
    const decoded = path.replace(/%(25|2e|2f|3b|5c)/gi, (encoded) => decodeURIComponent(encoded));
    if (decoded === path) return false;
    path = decoded;
  }
  return true;
}
