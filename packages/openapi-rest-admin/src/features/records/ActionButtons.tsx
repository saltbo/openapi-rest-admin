import { ChevronDownIcon } from 'lucide-react';
import { usePanel } from '~/features/editing';
import type { ResourceAction } from '~/shared/api';
import { useText } from '~/shared/lib/language';
import { Button } from '~/shared/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '~/shared/ui/dropdown-menu';

const MOST_SHOWN = 3;
const SHOWN_BESIDE_MENU = 2;

export function ActionButtons({ actions }: { actions: ResourceAction[] }) {
  const t = useText();
  const { open } = usePanel();
  const shown = actions.length > MOST_SHOWN ? actions.slice(0, SHOWN_BESIDE_MENU) : actions;
  const others = actions.slice(shown.length);
  const start = ({ name }: ResourceAction) => open({ kind: 'action', action: name });
  return (
    <>
      {shown.map((action) => (
        <Button key={action.name} variant="outline" onClick={() => start(action)}>
          {action.title}
        </Button>
      ))}
      {others.length > 0 && (
        <DropdownMenu>
          <DropdownMenuTrigger render={<Button variant="outline" />}>
            {t.moreActions}
            <ChevronDownIcon data-icon="inline-end" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-auto min-w-36">
            {others.map((action) => (
              <DropdownMenuItem key={action.name} onClick={() => start(action)}>
                {action.title}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </>
  );
}
