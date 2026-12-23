import { cn } from 'cn';
import { identityOf, lettersOf } from '~/shared/lib/identity';

const SHAPES = ['rounded-[30%]', 'rounded-full', 'rounded-[50%_50%_50%_14%]', 'rounded-[50%_50%_22%_22%]', 'rounded-[14%_50%_14%_50%]'];

const SIZES = {
  sm: 'size-7 text-xs',
  md: 'size-11 text-lg',
  lg: 'size-14 text-2xl',
};

interface ServiceMarkProps {
  id: string;
  name: string;
  size?: keyof typeof SIZES;
  isOnBand?: boolean;
  className?: string;
}

export function ServiceMark({ id, name, size = 'sm', isOnBand = false, className }: ServiceMarkProps) {
  const { hue, shape } = identityOf(id);
  return (
    <span
      aria-hidden="true"
      data-hue={hue}
      className={cn(
        'inline-flex shrink-0 items-center justify-center font-semibold tracking-tight select-none',
        isOnBand ? 'bg-white text-band!' : 'bg-primary text-primary-foreground!',
        SHAPES[shape],
        SIZES[size],
        className,
      )}
    >
      {lettersOf(name)}
    </span>
  );
}

const PIECES = [
  { hue: 'blue', shape: 'rounded-[30%]' },
  { hue: 'rust', shape: 'rounded-full' },
  { hue: 'pine', shape: 'rounded-[50%_50%_50%_14%]' },
  { hue: 'plum', shape: 'rounded-[14%_50%_14%_50%]' },
];

export function ProductMark({ isPlain = false, className }: { isPlain?: boolean; className?: string }) {
  return (
    <span aria-hidden="true" className={cn('grid size-6 shrink-0 grid-cols-2 gap-[2px]', className)}>
      {PIECES.map(({ hue, shape }) => (
        <span key={hue} data-hue={isPlain ? undefined : hue} className={cn(shape, isPlain ? 'bg-current' : 'bg-primary')} />
      ))}
    </span>
  );
}
