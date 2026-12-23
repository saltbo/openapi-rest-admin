import { cn } from 'cn';
import { placeOf } from '~/shared/lib/stable';

export function ProductMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true" className={cn('size-5 shrink-0', className)}>
      <path d="M1 1h18v4.5H5.5V19H1z" fill="currentColor" />
      <path d="M8.5 8.5H19V19H8.5z" className="fill-primary" />
    </svg>
  );
}

const TILES = ['bg-tile-1', 'bg-tile-2', 'bg-tile-3', 'bg-tile-4', 'bg-tile-5', 'bg-tile-6'];

export function ServiceMark({ name, className }: { name: string; className?: string }) {
  return (
    <span
      aria-hidden="true"
      data-initials={initialsOf(name)}
      className={cn(
        'inline-flex size-6 shrink-0 items-center justify-center rounded-sm text-[11px] leading-none font-bold text-white! select-none before:content-[attr(data-initials)]',
        TILES[placeOf(name, TILES.length)],
        className,
      )}
    />
  );
}

function initialsOf(name: string): string {
  const words = name.match(/[\p{L}]+|\p{N}+/gu) ?? [];
  const [first = '?', second] = words;
  const letters = second ? [...first][0] + [...second][0] : [...first].slice(0, 2).join('');
  return /^\p{Script=Han}/u.test(first) ? [...first][0] : letters[0].toUpperCase() + letters.slice(1);
}

const SHAPES = [
  <rect key="full" x="1" y="1" width="8" height="8" fill="currentColor" />,
  <path key="ring" d="M1.75 1.75h6.5v6.5h-6.5z" fill="none" stroke="currentColor" strokeWidth="1.5" />,
  <path key="lower" d="M1 5h8v4H1zM1 1h8v1.5H1z" fill="currentColor" />,
  <path key="left" d="M1 1h4v8H1zM7.5 1H9v8H7.5z" fill="currentColor" />,
  <path key="corner" d="M1 1v8h8z" fill="currentColor" />,
  <path key="point" d="M5 .3 9.7 5 5 9.7.3 5z" fill="currentColor" />,
];
const INKS = ['text-mark-1', 'text-mark-2', 'text-mark-3', 'text-mark-4', 'text-mark-5'];

export const STATE_MARKS = SHAPES.length * INKS.length;

export function StateMark({ place }: { place: number }) {
  return (
    <svg viewBox="0 0 10 10" aria-hidden="true" className={cn('size-2.5 shrink-0', INKS[place % INKS.length])}>
      {SHAPES[place % SHAPES.length]}
    </svg>
  );
}

export function SwitchMark({ isOn }: { isOn: boolean }) {
  return (
    <svg viewBox="0 0 10 10" aria-hidden="true" className={cn('size-2.5 shrink-0', isOn ? 'text-foreground' : 'text-muted-foreground')}>
      {SHAPES[isOn ? 0 : 1]}
    </svg>
  );
}
