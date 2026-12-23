import type { ReactNode } from 'react';
import { useText } from '~/shared/lib/language';
import { Skeleton } from '~/shared/ui/skeleton';

export function DetailSheet({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section aria-label={label} className="rounded-2xl bg-background p-4 shadow-sheet @4xl/admin:p-7">
      {children}
    </section>
  );
}

export function DetailSkeleton() {
  const t = useText();
  return (
    <div role="status" aria-label={t.loading} className="grid gap-x-8 gap-y-6 rounded-2xl bg-background p-4 shadow-sheet @2xl/admin:grid-cols-2 @4xl/admin:p-7">
      {Array.from({ length: 8 }, (_, index) => (
        <div key={index} className="flex flex-col gap-2">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-5 w-3/5" />
        </div>
      ))}
    </div>
  );
}
