import { useText } from '~/shared/lib/language';
import { Skeleton } from '~/shared/ui/skeleton';

export function TableSkeleton() {
  const t = useText();
  return (
    <div role="status" aria-label={t.loading} className="flex flex-col gap-6 rounded-2xl bg-background p-4 shadow-sheet">
      {Array.from({ length: 8 }, (_, index) => (
        <div key={index} className="flex items-center gap-6">
          <Skeleton className="h-5 w-2/5" />
          <Skeleton className="h-5 w-24 rounded-full" />
          <Skeleton className="ml-auto h-5 w-32" />
        </div>
      ))}
    </div>
  );
}
