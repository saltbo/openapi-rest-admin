import type { ReactNode } from 'react';
import { SheetFrame } from '~/shared/ui/sheet-frame';
import { Header } from './Header';

export function ConsoleFrame({ lead, offersSignIn, isFull = false, children }: { lead: ReactNode; offersSignIn?: boolean; isFull?: boolean; children: ReactNode }) {
  return (
    <div className="@container/admin flex min-h-(--admin-height,100dvh) flex-col">
      <Header lead={lead} offersSignIn={offersSignIn} />
      <SheetFrame isAlone>{isFull ? children : <div className="mx-auto w-full max-w-3xl px-4 py-10">{children}</div>}</SheetFrame>
    </div>
  );
}
