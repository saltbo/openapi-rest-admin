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
const CHIP = { simulated: 'bg-secondary text-secondary-foreground', real: 'bg-foreground text-background' };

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
      <aside ref={bar} aria-label={t.dataSource} data-data={data} className="flex flex-wrap items-center gap-x-3 gap-y-0.5 bg-background px-3 py-1.5 text-xs text-muted-foreground sm:px-5">
        <strong className={`rounded-full px-2.5 py-0.5 font-semibold ${CHIP[data]}`}>{label}</strong>
        {notApplied ? <span role="status">{t.notApplied(notApplied.join(', '))}</span> : <span className="hidden md:inline">{isSimulated ? t.simulatedHint : realHint}</span>}
        <div className="flex flex-wrap items-center gap-x-4 font-medium text-foreground sm:ml-auto [&>*]:cursor-pointer [&>*]:rounded-sm [&>*]:py-1 [&>*]:underline-offset-4 [&>*]:outline-none [&>*]:hover:underline [&>*]:focus-visible:ring-3 [&>*]:focus-visible:ring-ring">{children}</div>
      </aside>
      {(isCovered || !isInView) && (
        <div
          role="note"
          data-data={data}
          className={`pointer-events-none fixed right-3 bottom-3 z-[2147483647] rounded-full px-3.5 py-1 font-semibold shadow-lg ring-2 ring-background sm:right-auto sm:left-3 ${CHIP[data]}`}
        >
          {label}
        </div>
      )}
    </>
  );
}
