import { useText } from '~/shared/lib/language';
import { Skeleton } from '~/shared/ui/skeleton';

export function TableSkeleton() {
  const t = useText();
  return (
    <div role="status" aria-label={t.loading} className="flex flex-col gap-3 rounded-lg border p-3">
      {Array.from({ length: 6 }, (_, index) => (
        <Skeleton key={index} className="h-5" />
      ))}
    </div>
  );
}
