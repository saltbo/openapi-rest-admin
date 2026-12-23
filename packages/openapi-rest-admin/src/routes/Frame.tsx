import type { ReactNode } from 'react';

export function Frame({ header, children }: { header: ReactNode; children: ReactNode }) {
  return (
    <div className="@container/admin min-h-(--admin-height,100dvh)">
      <div className="flex min-h-(--admin-height,100dvh) flex-col [--frame-top:48px] @4xl/admin:flex-row @4xl/admin:[--frame-top:0px]">
        {header}
        <main className="@container/main flex min-w-0 flex-1 flex-col bg-background [--work-height:calc(var(--admin-height,100dvh)-var(--frame-top))]">{children}</main>
      </div>
    </div>
  );
}
