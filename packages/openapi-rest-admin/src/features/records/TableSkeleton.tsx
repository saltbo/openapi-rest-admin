import { useText } from '~/shared/lib/language';
import { Skeleton } from '~/shared/ui/skeleton';

const WIDTHS = ['w-28', 'w-40', 'w-24', 'w-36', 'w-20'];

export function TableSkeleton({ rows = 12 }: { rows?: number }) {
  const t = useText();
  return (
    <div role="status" aria-label={t.loading} className="min-h-0 flex-1 overflow-hidden">
      <div className="h-8 border-b bg-muted" />
      {Array.from({ length: rows }, (_, row) => (
        <div key={row} className="flex h-8 items-center gap-10 border-b px-4">
          {WIDTHS.map((width, index) => (
            <Skeleton key={index} className={`h-3 shrink-0 ${WIDTHS[(index + row) % WIDTHS.length] ?? width}`} />
          ))}
        </div>
      ))}
    </div>
  );
}
