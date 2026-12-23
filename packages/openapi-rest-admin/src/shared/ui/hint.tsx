import { useEffect, useRef, useState } from 'react';
import { useText } from '~/shared/lib/language';
import { Markdown } from './markdown';

export function Hint({ text }: { text: string }) {
  const t = useText();
  const shown = useRef<HTMLDivElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [isCut, setIsCut] = useState(false);
  useEffect(() => {
    const measured = new ResizeObserver(([{ target }]) => setIsCut((current) => current || target.scrollHeight > target.clientHeight + 1));
    measured.observe(shown.current!);
    return () => measured.disconnect();
  }, [text]);
  return (
    <div className="flex flex-col items-start text-xs text-muted-foreground">
      <div ref={shown} className={isOpen ? undefined : 'line-clamp-2'}>
        <Markdown text={text} className="block [&>*+*]:mt-2" />
      </div>
      {isCut && (
        <button
          type="button"
          aria-expanded={isOpen}
          className="rounded-sm font-medium text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring"
          onClick={() => setIsOpen(!isOpen)}
        >
          {isOpen ? t.showLess : t.showMore}
        </button>
      )}
    </div>
  );
}
