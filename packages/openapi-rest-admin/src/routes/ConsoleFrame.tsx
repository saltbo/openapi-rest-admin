import type { ReactNode } from 'react';
import { Header } from './Header';

interface ConsoleFrameProps {
  lead: ReactNode;
  isOfService?: boolean;
  offersSignIn?: boolean;
  children: ReactNode;
}

export function ConsoleFrame({ lead, isOfService = false, offersSignIn, children }: ConsoleFrameProps) {
  return (
    <div className="@container/admin flex min-h-(--admin-height,100dvh) flex-col">
      <Header lead={lead} isOfService={isOfService} offersSignIn={offersSignIn} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 @4xl/admin:px-8 @4xl/admin:py-9">{children}</main>
    </div>
  );
}
