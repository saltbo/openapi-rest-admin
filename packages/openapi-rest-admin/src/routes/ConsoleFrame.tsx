import type { ReactNode } from 'react';
import { Header } from './Header';

export function ConsoleFrame({ lead, offersSignIn, children }: { lead: ReactNode; offersSignIn?: boolean; children: ReactNode }) {
  return (
    <div className="@container/admin flex min-h-(--admin-height,100dvh) flex-col">
      <Header lead={lead} offersSignIn={offersSignIn} />
      <main className="mx-auto w-full max-w-5xl flex-1 p-4 @4xl/admin:px-8 @4xl/admin:py-6">{children}</main>
    </div>
  );
}
