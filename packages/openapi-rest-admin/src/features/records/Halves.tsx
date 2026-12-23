import type { ReactNode } from 'react';
import type { Resource } from '~/shared/api';
import { useText } from '~/shared/lib/language';
import { Button } from '~/shared/ui/button';

const RELATED = 'data-related';

export function Halves({ aside, children }: { aside: ReactNode; children: ReactNode }) {
  if (!aside) return <>{children}</>;
  return (
    <div className="grid flex-1 grid-cols-1 content-start @5xl/main:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] @5xl/main:content-stretch">
      <div className="min-w-0">{children}</div>
      <div {...{ [RELATED]: '' }} className="min-w-0 scroll-mt-32 border-t-2 border-t-foreground @5xl/main:border-t-0 @5xl/main:border-l @5xl/main:border-l-input">
        <div className="@5xl/main:sticky @5xl/main:top-13">{aside}</div>
      </div>
    </div>
  );
}

export function ToRelated({ resource }: { resource: Resource }) {
  const t = useText();
  return (
    <Button
      variant="ghost"
      className="@5xl/main:hidden"
      onClick={({ currentTarget }) => currentTarget.closest('main')?.querySelector(`[${RELATED}]`)?.scrollIntoView({ block: 'start' })}
    >
      {t.toRelated(resource.children.length)}
    </Button>
  );
}
