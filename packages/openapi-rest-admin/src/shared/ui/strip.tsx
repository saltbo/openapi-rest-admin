import { cn } from 'cn';
import type { ReactNode } from 'react';

interface StripProps {
  before?: ReactNode;
  title: string;
  level?: 'h1' | 'h2';
  mark?: ReactNode;
  detail?: ReactNode;
  className?: string;
  children?: ReactNode;
}

export function Strip({ before, title, mark, detail, level: Title = 'h1', className, children }: StripProps) {
  return (
    <header className={cn('flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-b bg-background px-4 py-2', className)}>
      <div className="flex min-h-8 min-w-0 flex-wrap items-center gap-x-3 gap-y-0.5">
        {before}
        {mark}
        <Title className="min-w-0 text-xl leading-7 font-semibold tracking-tight wrap-anywhere">{title}</Title>
        {detail && <div className="min-w-0 pt-1 font-mono text-xs wrap-anywhere text-muted-foreground">{detail}</div>}
      </div>
      {children && <div className="ml-auto flex flex-wrap items-center gap-1.5">{children}</div>}
    </header>
  );
}
