import { useText } from '~/shared/lib/language';
import { Skeleton } from '~/shared/ui/skeleton';

const WIDTHS = ['w-24', 'w-48', 'w-16', 'w-32'];

export function TableSkeleton({ rows = 8 }: { rows?: number }) {
  const t = useText();
  return (
    <div role="status" aria-label={t.loading} className="flex flex-col divide-y">
      <div className="h-8 bg-muted" />
      {Array.from({ length: rows }, (_, row) => (
        <div key={row} className="flex h-9 items-center gap-8 px-4 @4xl/admin:px-5">
          {WIDTHS.map((width) => (
            <Skeleton key={width} className={`h-3 ${width}`} />
          ))}
        </div>
      ))}
    </div>
  );
}

export function RecordSkeleton() {
  const t = useText();
  return (
    <div role="status" aria-label={t.loading} className="grid flex-1 grid-cols-1 gap-6 px-4 pb-6 @3xl/page:grid-cols-[minmax(0,1fr)_19.5rem] @3xl/page:gap-10 @4xl/admin:px-5">
      {[8, 7].map((count, column) => (
        <div key={count} className={column === 1 ? 'flex flex-col gap-4' : 'flex max-w-prose flex-col gap-4'}>
          {Array.from({ length: count }, (_, index) => (
            <Skeleton key={index} className={`h-3 ${index % 3 === 2 ? 'w-1/2' : ''}`} />
          ))}
        </div>
      ))}
    </div>
  );
}
