import { FlaskConicalIcon, RadioTowerIcon } from 'lucide-react';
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
  const Glyph = isSimulated ? FlaskConicalIcon : RadioTowerIcon;
  return (
    <>
      <aside ref={bar} aria-label={t.dataSource} data-data={data} className="flex min-h-8 flex-wrap items-center gap-x-2.5 bg-data px-3 py-1 text-xs text-data-foreground">
        <Glyph aria-hidden="true" className="size-3.5 shrink-0" />
        <strong className="font-semibold">{label}</strong>
        {notApplied ? <span role="status">{t.notApplied(notApplied.join(', '))}</span> : <span className="hidden opacity-80 lg:inline">{isSimulated ? t.simulatedHint : realHint}</span>}
        <div className="flex flex-wrap items-center gap-x-2.5 sm:ml-auto sm:gap-x-4 [&>*]:py-0.5 [&>*]:underline [&>*]:decoration-current/35 [&>*]:underline-offset-3 [&>*:hover]:decoration-current">{children}</div>
      </aside>
      {(isCovered || !isInView) && (
        <div
          role="note"
          data-data={data}
          className="pointer-events-none fixed right-3 bottom-3 z-[2147483647] rounded-md text-xs shadow-sheet bg-data px-3 py-1 font-semibold text-data-foreground sm:right-auto sm:left-3"
        >
          {label}
        </div>
      )}
    </>
  );
}
