import { cn } from 'cn';

const TONES = 6;

export function hashOf(text: string): number {
  let hash = 0;
  for (const letter of text) hash = (hash * 31 + letter.codePointAt(0)!) >>> 0;
  return hash;
}

export const toneOf = (text: string): number => (((hashOf(text) * 2654435761) >>> 16) % TONES) + 1;

export function monogramOf(name: string): string {
  const words = name.match(/\p{Lu}?\p{Ll}+|\p{Lu}+(?!\p{Ll})|\p{Lo}+|\p{N}+/gu) ?? [name];
  const [first, second] = words;
  if (/^\p{Lo}/u.test(first)) return [...first][0];
  if (second && !/^\p{Lo}/u.test(second)) return `${[...first][0]}${[...second][0]}`.toUpperCase();
  const [initial, next = ''] = first;
  return `${initial.toUpperCase()}${next.toLowerCase()}`;
}

export function ServiceMark({ name, isLarge = false }: { name: string; isLarge?: boolean }) {
  return (
    <span
      aria-hidden="true"
      data-letters={monogramOf(name)}
      data-tone={toneOf(name)}
      className={cn('inline-flex shrink-0 items-center justify-center bg-tone font-semibold tracking-tight text-on-tone! select-none before:content-[attr(data-letters)]', isLarge ? 'size-8 rounded-md text-sm leading-none' : 'size-6 rounded-md text-[11px] leading-none')}
    />
  );
}

export function ProductMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={cn('size-6 shrink-0', className)}>
      <rect width="24" height="24" rx="5" className="fill-primary" />
      <path d="M5 7.5h10M9 12h10M5 16.5h10" className="stroke-primary-foreground" strokeWidth="2.5" fill="none" />
    </svg>
  );
}
