import { XIcon } from 'lucide-react';
import { type ReactNode, useRef } from 'react';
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

const FIELD = 'input:not([disabled]), select:not([disabled]), textarea:not([disabled])';

export function Panel({ title, description, isOpen, side = 'right', onClose, children }: PanelProps) {
  const t = useText();
  const content = useRef<HTMLDivElement>(null);
  const firstField = (openedBy: string) => (openedBy === 'touch' ? null : content.current?.querySelector<HTMLElement>(FIELD)) ?? true;
  return (
    <Sheet open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <SheetContent
        side={side}
        data-frame={side === 'left' || undefined}
        initialFocus={firstField}
        showCloseButton={false}
        className={side === 'left' ? 'gap-0 data-[side=left]:w-72' : 'gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-2xl'}
      >
        <SheetHeader className="flex-row items-start justify-between gap-4 border-b px-4 py-2.5">
          <div className="min-w-0">
            <SheetTitle className="leading-7 font-semibold wrap-anywhere">{title}</SheetTitle>
            {description && <SheetDescription>{description}</SheetDescription>}
          </div>
          <SheetClose render={<Button variant="ghost" size="icon-sm" aria-label={t.close} />}>
            <XIcon />
          </SheetClose>
        </SheetHeader>
        <div ref={content} className={`flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain ${side === 'left' ? 'pt-3' : 'p-4'}`}>{children}</div>
      </SheetContent>
    </Sheet>
  );
}
