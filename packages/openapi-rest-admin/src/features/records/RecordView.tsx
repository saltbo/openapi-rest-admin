import { cn } from 'cn';
import { ChevronRightIcon } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { useText } from '~/shared/lib/language';
import { Button } from '~/shared/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '~/shared/ui/collapsible';
import type { ArrangedRecord, FactGroup } from './arrangeRecord';
import { FactList, Structures } from './FieldValue';

const MOST_ADDRESSES = 3;
const MOST_ON_A_PHONE = 6;
const MOST_IN_VIEW = 14;

interface RecordViewProps {
  arranged: ArrangedRecord;
  label: string;
  head?: ReactNode;
  related?: ReactNode;
}

export function RecordView({ arranged: { texts, groups, structures, empty }, label, head, related }: RecordViewProps) {
  const t = useText();
  const hasMain = texts.length > 0 || structures.length > 0 || Boolean(related);
  const staysInView = groups.reduce((count, { entries }) => count + entries.length, 0) <= MOST_IN_VIEW;
  const facts = (
    <>
      {groups.map((group) => (
        <Facts key={typeof group.title === 'string' ? group.title : `of ${group.title.name}`} group={group} isSpread={!hasMain} />
      ))}
      {empty.length > 0 && (
        <Folded label={t.emptyFields(empty.length)}>
          <p className="text-xs/5 wrap-anywhere text-muted-foreground">{empty.join(', ')}</p>
        </Folded>
      )}
      {groups.length + empty.length === 0 && !hasMain && <p className="text-muted-foreground">{t.empty}</p>}
    </>
  );
  if (!hasMain) {
    return (
      <>
        {head}
        <section aria-label={label} className={cn('flex flex-col gap-5', head && 'px-4 pt-2 pb-6 @4xl/admin:px-5')}>
          {facts}
        </section>
      </>
    );
  }
  return (
    <section aria-label={label} className={cn('grid flex-1 grid-cols-1 content-start gap-y-6', head && 'gap-y-0 @3xl/page:grid-cols-[minmax(0,1fr)_22rem] @3xl/page:grid-rows-[auto_minmax(0,1fr)] @3xl/page:content-stretch')}>
      {head && <div className="min-w-0">{head}</div>}
      <div className={cn('flex flex-col gap-5', head && 'px-4 pb-6 @3xl/page:col-start-2 @3xl/page:row-span-2 @3xl/page:row-start-1 @3xl/page:rounded-br-xl @3xl/page:bg-muted @3xl/page:px-5 @3xl/page:pt-4')}>
        <div className={cn('flex flex-col gap-5', head && staysInView && '@3xl/page:sticky @3xl/page:top-16')}>{facts}</div>
      </div>
      <div className={cn('flex min-w-0 flex-col gap-7', head && 'px-4 pt-1.5 pb-8 @4xl/admin:px-5')}>
        {texts.length > 0 && (
          <div className="flex max-w-prose flex-col gap-4">
            {texts.map(({ name, value }) => (
              <section key={name} aria-label={name} className="flex flex-col gap-1">
                <h2 className="text-xs font-medium text-muted-foreground">{name}</h2>
                <p className="text-sm/6 whitespace-pre-wrap wrap-anywhere">{Array.isArray(value) ? value.join('\n') : String(value)}</p>
              </section>
            ))}
          </div>
        )}
        {related}
        {structures.length > 0 && (
          <section aria-label={t.details} className="flex flex-col gap-1">
            <h2 className="text-sm font-semibold">{t.details}</h2>
            <Structures entries={structures} />
          </section>
        )}
      </div>
    </section>
  );
}

function Facts({ group: { title, entries }, isSpread }: { group: FactGroup; isSpread: boolean }) {
  const t = useText();
  const [showsAll, setShowsAll] = useState(false);
  const name = typeof title === 'string' ? t.factGroups[title] : title.name;
  if (title === 'addresses' && entries.length > MOST_ADDRESSES) {
    return (
      <Folded label={`${name} (${entries.length})`}>
        <FactList entries={entries} isSpread={isSpread} />
      </Folded>
    );
  }
  const rest = entries.slice(MOST_ON_A_PHONE);
  return (
    <div className="flex flex-col gap-0.5">
      <h2 className="pb-0.5 text-sm font-semibold">{name}</h2>
      <FactList entries={isSpread ? entries : entries.slice(0, MOST_ON_A_PHONE)} isSpread={isSpread} />
      {!isSpread && rest.length > 0 && (
        <>
          <div className={showsAll ? undefined : 'hidden @3xl/page:block'}>
            <FactList entries={rest} />
          </div>
          {!showsAll && (
            <Button variant="link" size="sm" className="self-start px-0 @3xl/page:hidden" onClick={() => setShowsAll(true)}>
              {t.showAll(entries.length)}
            </Button>
          )}
        </>
      )}
    </div>
  );
}

function Folded({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Collapsible>
      <CollapsibleTrigger render={<Button variant="ghost" size="sm" className="group/trigger -ml-1.5 text-muted-foreground" />}>
        <ChevronRightIcon data-icon="inline-start" className="transition-transform group-aria-expanded/trigger:rotate-90" />
        {label}
      </CollapsibleTrigger>
      <CollapsibleContent className="pt-1">{children}</CollapsibleContent>
    </Collapsible>
  );
}
