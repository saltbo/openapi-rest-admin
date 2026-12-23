import { usePanel } from '~/features/editing';
import type { ActionGroup } from '~/shared/api';
import { useText } from '~/shared/lib/language';
import { titleOfTag } from '~/shared/lib/names';
import { Strip } from '~/shared/ui/strip';
import { ActionList } from './ActionList';
import { ActionPanels } from './ActionPanels';

export function ActionGroupPage({ group: { tag, actions } }: { group: ActionGroup }) {
  const t = useText();
  const { open } = usePanel();
  const title = titleOfTag(tag) || t.actions;
  return (
    <div className="flex flex-col">
      <Strip title={title} />
      <div className="flex max-w-3xl flex-col gap-4 p-4">
      <p className="text-muted-foreground">{t.actionsHint}</p>
      <ActionList actions={actions} onStart={({ name }) => open({ kind: 'action', action: name })} />
      </div>
      <ActionPanels actions={actions} page="" name="" title={title} />
    </div>
  );
}
