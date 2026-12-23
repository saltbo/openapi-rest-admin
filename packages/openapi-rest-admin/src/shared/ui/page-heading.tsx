import { cn } from 'cn';
import type { ReactNode } from 'react';

interface PageHeadingProps {
  above?: ReactNode;
  mark?: ReactNode;
  title: string;
  hint?: string;
  actions?: ReactNode;
  tabs?: ReactNode;
  children?: ReactNode;
}

export function PageHeading({ above, mark, title, hint, actions, tabs, children }: PageHeadingProps) {
  return (
    <header className={cn('-mx-(--page) flex flex-col gap-1.5 bg-wash px-(--page) pt-3.5 text-wash-foreground [--muted-foreground:var(--wash-muted)]', tabs ? 'pb-0' : 'pb-4')}>
      {above}
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="flex min-w-0 items-start gap-4">
          {mark}
          <div className="flex min-w-0 flex-col gap-1.5">
            <h1 title={hint} className="text-2xl font-semibold tracking-tight wrap-anywhere">
              {title}
            </h1>
            {children}
          </div>
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2 text-foreground empty:hidden">{actions}</div>}
      </div>
      {tabs}
    </header>
  );
}
