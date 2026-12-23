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
      {title && <h3 className="border-b-2 border-foreground pb-1 font-semibold">{title}</h3>}
      <ul>
        {actions.map((action) => {
          const { summary } = action.operation;
          const detail = summary && summary.replace(/\.$/, '') !== action.title ? summary : undefined;
          return (
            <li key={action.name} className="border-b">
              <button
                type="button"
                className="group/action flex w-full min-w-0 items-center justify-between gap-3 min-h-9 px-1 py-1.5 text-left outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset pointer-coarse:min-h-11"
                onClick={() => onStart(action)}
              >
                <span className="flex min-w-0 flex-col">
                  <span className={`font-medium wrap-anywhere ${isDestructive ? 'text-destructive' : ''}`}>{action.title}</span>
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
