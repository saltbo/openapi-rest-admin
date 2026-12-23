import { cn } from 'cn';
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
        initialFocus={firstField}
        showCloseButton={false}
        className={side === 'left' ? 'gap-0 data-[side=left]:w-72' : 'gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-2xl'}
      >
        <SheetHeader className={cn('flex-row items-start justify-between gap-4', side === 'left' ? 'bg-ground px-4 pt-3 pb-0' : 'bg-wash px-5 py-3.5 [--muted-foreground:var(--wash-muted)]')}>
          <div className="min-w-0">
            <SheetTitle className={cn('text-lg font-semibold wrap-anywhere', side === 'right' && 'text-wash-foreground')}>{title}</SheetTitle>
            {description && <SheetDescription>{description}</SheetDescription>}
          </div>
          <SheetClose render={<Button variant="ghost" size="icon-sm" aria-label={t.close} />}>
            <XIcon />
          </SheetClose>
        </SheetHeader>
        <div ref={content} className={cn('min-h-0 flex-1 overflow-y-auto overscroll-contain', side === 'left' ? 'bg-ground p-3' : 'p-5')}>{children}</div>
      </SheetContent>
    </Sheet>
  );
}
