import { cn } from 'cn';
import type { ReactNode } from 'react';

export function SheetFrame({ isAlone = false, children }: { isAlone?: boolean; children: ReactNode }) {
  return (
    <main
      className={cn(
        '@container/page relative flex min-w-0 flex-1 flex-col bg-background shadow-sheet @4xl/admin:mr-2 @4xl/admin:mb-2 @4xl/admin:rounded-xl',
        isAlone && '@4xl/admin:ml-2',
      )}
    >
      <div aria-hidden="true" className="pointer-events-none sticky top-11 z-[15] -mb-3 hidden h-3 overflow-hidden @4xl/admin:block">
        <div className="h-6 rounded-xl shadow-[0_0_0_12px_var(--sidebar)]" />
      </div>
      {children}
    </main>
  );
}
