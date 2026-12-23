import type { ReactNode } from 'react';
import { Frame } from './Frame';
import { Header } from './Header';

export function ConsoleFrame({ lead, offersSignIn, children }: { lead: ReactNode; offersSignIn?: boolean; children: ReactNode }) {
  return (
    <Frame header={<Header lead={lead} offersSignIn={offersSignIn} />}>
      <div className="flex flex-1 flex-col p-4 @4xl/admin:p-6">{children}</div>
    </Frame>
  );
}
