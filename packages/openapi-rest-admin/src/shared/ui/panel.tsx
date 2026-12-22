import { XIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { useText } from '~/shared/lib/language';
import { Button } from './button';
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetHeader, SheetTitle } from './sheet';

interface PanelProps {
  title: string;
  description?: string;
  isOpen: boolean;
  side?: 'left' | 'right';
  onClose: () => void;
  children: ReactNode;
}

export function Panel({ title, description, isOpen, side = 'right', onClose, children }: PanelProps) {
  const t = useText();
  return (
    <Sheet open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <SheetContent
        side={side}
        showCloseButton={false}
        className={side === 'left' ? 'gap-0 data-[side=left]:w-72' : 'gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-xl'}
      >
        <SheetHeader className="flex-row items-start justify-between gap-4 border-b px-4 py-3">
          <div className="min-w-0">
            <SheetTitle className="wrap-anywhere">{title}</SheetTitle>
            {description && <SheetDescription>{description}</SheetDescription>}
          </div>
          <SheetClose render={<Button variant="ghost" size="icon-sm" aria-label={t.close} />}>
            <XIcon />
          </SheetClose>
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4">{children}</div>
      </SheetContent>
    </Sheet>
  );
}
