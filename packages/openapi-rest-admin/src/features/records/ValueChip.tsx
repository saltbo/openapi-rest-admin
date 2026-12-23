import { cn } from 'cn';
import type { Schema } from '~/shared/api';
import { hashOf } from '~/shared/ui/marks';

const SHAPES = [
  <circle key="disc" cx="5" cy="5" r="4" fill="currentColor" />,
  <circle key="ring" cx="5" cy="5" r="3.25" fill="none" stroke="currentColor" strokeWidth="1.75" />,
  <path key="diamond" d="M5 .5 9.5 5 5 9.5.5 5Z" fill="currentColor" />,
  <path key="half" d="M5 1.75a3.25 3.25 0 0 1 0 6.5a3.25 3.25 0 0 1 0-6.5M5 1.75v6.5a3.25 3.25 0 0 0 0-6.5" fill="currentColor" stroke="currentColor" strokeWidth="1.5" fillRule="evenodd" />,
  <rect key="square" x="1.25" y="1.25" width="7.5" height="7.5" rx="1" fill="currentColor" />,
  <path key="triangle" d="M5 1 9.25 8.75H.75Z" fill="currentColor" />,
];

export function ValueChip({ value, schema, isState = false }: { value: string; schema: Schema; isState?: boolean }) {
  const place = schema.enum?.findIndex((choice) => String(choice) === value) ?? -1;
  const index = place >= 0 ? place : hashOf(value);
  const shape = (index + Math.floor(index / SHAPES.length)) % SHAPES.length;
  return (
    <span
      data-tone={(index % SHAPES.length) + 1}
      className={cn('inline-flex max-w-full items-center gap-1.5 align-top', isState && 'h-5 rounded-md bg-tone/12 px-1.5 text-xs font-medium text-tone')}
    >
      <svg viewBox="0 0 10 10" aria-hidden="true" className={cn('size-2 shrink-0', isState ? 'text-tone' : 'text-muted-foreground')}>
        {SHAPES[shape]}
      </svg>
      <span className="truncate">{value}</span>
    </span>
  );
}
