import { type ReactNode, useEffect, useRef, useState } from 'react';
import type { RealState } from '~/shared/config/site';
import { useText } from '~/shared/lib/language';

interface DataSourceBarProps {
  isSimulated: boolean;
  state?: RealState;
  isCovered: boolean;
  notApplied?: string[];
  onHeight: (height: number) => void;
  children: ReactNode;
}

const HALF = 0.5;

export function DataSourceBar({ isSimulated, state, isCovered, notApplied, onHeight, children }: DataSourceBarProps) {
  const t = useText();
  const bar = useRef<HTMLElement>(null);
  const [isInView, setIsInView] = useState(true);
  useEffect(() => {
    const seen = new IntersectionObserver(([entry]) => setIsInView(entry.intersectionRatio >= HALF), { threshold: HALF });
    const sized = new ResizeObserver(() => onHeight(bar.current!.offsetHeight));
    seen.observe(bar.current!);
    sized.observe(bar.current!);
    return () => {
      seen.disconnect();
      sized.disconnect();
    };
  }, [onHeight]);
  const data = isSimulated ? 'simulated' : 'real';
  const isUnverified = state === 'account';
  const label = isSimulated ? t.simulated : isUnverified ? `${t.real} · ${t.notVerified}` : t.real;
  const realHint = isUnverified ? t.notVerifiedHint : state?.startsWith('account-') ? t.accountHint : t.realHint;
  return (
    <>
      <aside ref={bar} aria-label={t.dataSource} data-data={data} data-frame className="flex flex-wrap items-center gap-x-3 border-b bg-background px-3 py-1 text-xs text-foreground sm:px-4">
        <strong className="flex items-center gap-2 font-semibold">
          <SourceMark isSimulated={isSimulated} />
          {label}
        </strong>
        {notApplied ? <span role="status">{t.notApplied(notApplied.join(', '))}</span> : <span className="hidden text-muted-foreground lg:inline">{isSimulated ? t.simulatedHint : realHint}</span>}
        <div className="ml-auto flex flex-wrap items-center gap-x-4 [&>*]:follow [&>*]:cursor-pointer [&>*]:py-1">{children}</div>
      </aside>
      {(isCovered || !isInView) && (
        <div
          role="note"
          data-data={data}
          data-frame
          className="pointer-events-none fixed right-3 bottom-3 z-[2147483647] flex items-center gap-2 rounded-sm border border-input bg-background px-2.5 py-1 text-xs font-semibold text-foreground sm:right-auto sm:left-3"
        >
          <SourceMark isSimulated={isSimulated} />
          {label}
        </div>
      )}
    </>
  );
}

function SourceMark({ isSimulated }: { isSimulated: boolean }) {
  return (
    <svg viewBox="0 0 12 12" aria-hidden="true" className="size-3 shrink-0">
      {isSimulated ? <path d="M1 1h2v10H1zM5 1h2v10H5zM9 1h2v10H9z" fill="currentColor" /> : <path d="M1 1h10v10H1z" fill="currentColor" />}
    </svg>
  );
}
