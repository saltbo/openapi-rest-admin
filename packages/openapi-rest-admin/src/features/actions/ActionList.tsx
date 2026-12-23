import { ChevronRightIcon } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { ResourceAction } from '~/shared/api';
import { useText } from '~/shared/lib/language';
import { Input } from '~/shared/ui/input';
import { arrangeActions, findActions, groupActions, MOST_IN_MENU } from './arrangeActions';

interface ActionListProps {
  actions: ResourceAction[];
  onStart: (action: ResourceAction) => void;
}

export function ActionList({ actions, onStart }: ActionListProps) {
  const t = useText();
  const [query, setQuery] = useState('');
  const found = useMemo(() => findActions(actions, query), [actions, query]);
  const { ordinary, reaching } = arrangeActions(found);
  const groups = groupActions(ordinary);
  return (
    <div className="flex flex-col gap-5">
      {actions.length > MOST_IN_MENU && (
        <div className="flex flex-col gap-2">
          <Input type="search" aria-label={t.searchActions} placeholder={t.searchActions} value={query} onChange={(event) => setQuery(event.target.value)} />
          <p role="status" className="text-muted-foreground">
            {t.actionCount(found.length)}
          </p>
        </div>
      )}
      {groups.map(({ tag, actions: grouped }) => (
        <Section key={tag} title={groups.length > 1 ? tag || t.other : undefined} actions={grouped} onStart={onStart} />
      ))}
      {reaching.length > 0 && <Section title={t.reachesAll} actions={reaching} onStart={onStart} isDestructive />}
    </div>
  );
}

function Section({ title, actions, onStart, isDestructive }: ActionListProps & { title?: string; isDestructive?: boolean }) {
  return (
    <section aria-label={title}>
      {title && <h3 className="mb-1 text-base font-semibold">{title}</h3>}
      <ul className="-mx-2">
        {actions.map((action) => {
          const { summary } = action.operation;
          const detail = summary && summary.replace(/\.$/, '') !== action.title ? summary : undefined;
          return (
            <li key={action.name} className="border-b last:border-0">
              <button
                type="button"
                className="group/action flex w-full min-w-0 items-center justify-between gap-3 rounded-lg px-2 py-2.5 text-left outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring"
                onClick={() => onStart(action)}
              >
                <span className="flex min-w-0 flex-col">
                  <span className={`font-medium wrap-anywhere ${isDestructive ? 'text-destructive' : 'group-hover/action:text-primary'}`}>{action.title}</span>
                  {detail && <span className="text-xs text-muted-foreground">{detail}</span>}
                </span>
                <ChevronRightIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
