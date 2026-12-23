import { ChevronDownIcon } from 'lucide-react';
import { usePanel } from '~/features/editing';
import type { ResourceAction } from '~/shared/api';
import { useText } from '~/shared/lib/language';
import { Button } from '~/shared/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from '~/shared/ui/dropdown-menu';
import { ActionItems } from './ActionItems';
import { arrangeActions, MOST_IN_MENU, shownAsButtons } from './arrangeActions';

interface ActionButtonsProps {
  actions: ResourceAction[];
  record?: string;
  isCompact?: boolean;
}

export function ActionButtons({ actions, record, isCompact = false }: ActionButtonsProps) {
  const t = useText();
  const { open } = usePanel();
  const size = isCompact ? 'sm' : 'default';
  const { ordinary, reaching } = arrangeActions(actions);
  const shown = shownAsButtons(ordinary);
  const inMenu = ordinary.length - shown + reaching.length;
  return (
    <>
      {ordinary.slice(0, shown).map(({ name, title }) => (
        <Button key={name} variant="outline" size={size} className={`h-auto max-w-full whitespace-normal ${isCompact ? 'min-h-7' : 'min-h-8'}`} onClick={() => open({ kind: 'action', action: name, record })}>
          {title}
        </Button>
      ))}
      {inMenu > MOST_IN_MENU && (
        <Button variant="outline" size={size} onClick={() => open({ kind: 'actions', record })}>
          {t.allActions(actions.length)}
        </Button>
      )}
      {inMenu > 0 && inMenu <= MOST_IN_MENU && (
        <DropdownMenu>
          <DropdownMenuTrigger render={<Button variant="outline" size={size} />}>
            {t.moreActions}
            <ChevronDownIcon data-icon="inline-end" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-auto max-w-[min(24rem,calc(100vw-2rem))] min-w-36">
            <ActionItems ordinary={ordinary.slice(shown)} reaching={reaching} record={record} />
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </>
  );
}
