import { usePanel } from '~/features/editing';
import type { ResourceAction } from '~/shared/api';
import { useText } from '~/shared/lib/language';
import { DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator } from '~/shared/ui/dropdown-menu';
import { arrangeActions, MOST_IN_MENU } from './arrangeActions';

const SHOWN_OF_MANY = 5;

interface ActionItemsProps {
  ordinary: ResourceAction[];
  reaching: ResourceAction[];
  record?: string;
}

export function ActionItems({ ordinary, reaching, record }: ActionItemsProps) {
  const t = useText();
  const { open } = usePanel();
  const start = ({ name }: ResourceAction) => open({ kind: 'action', action: name, record });
  return (
    <>
      {ordinary.map((action) => (
        <DropdownMenuItem key={action.name} onClick={() => start(action)}>
          {action.title}
        </DropdownMenuItem>
      ))}
      {ordinary.length > 0 && reaching.length > 0 && <DropdownMenuSeparator />}
      {reaching.length > 0 && (
        <DropdownMenuGroup>
          <DropdownMenuLabel>{t.reachesAll}</DropdownMenuLabel>
          {reaching.map((action) => (
            <DropdownMenuItem key={action.name} variant="destructive" onClick={() => start(action)}>
              {action.title}
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
      )}
    </>
  );
}

export function RecordActionItems({ actions, record }: { actions: ResourceAction[]; record?: string }) {
  const t = useText();
  const { open } = usePanel();
  const { ordinary, reaching } = arrangeActions(actions);
  if (actions.length <= MOST_IN_MENU) return <ActionItems ordinary={ordinary} reaching={reaching} record={record} />;
  return (
    <>
      <ActionItems ordinary={ordinary.slice(0, SHOWN_OF_MANY)} reaching={[]} record={record} />
      <DropdownMenuItem onClick={() => open({ kind: 'actions', record })}>{t.allActions(actions.length)}</DropdownMenuItem>
    </>
  );
}
