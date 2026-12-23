import { usePanel } from '~/features/editing';
import type { ActionGroup } from '~/shared/api';
import { useText } from '~/shared/lib/language';
import { titleOfTag } from '~/shared/lib/names';
import { ActionList } from './ActionList';
import { ActionPanels } from './ActionPanels';

export function ActionGroupPage({ group: { tag, actions } }: { group: ActionGroup }) {
  const t = useText();
  const { open } = usePanel();
  const title = titleOfTag(tag) || t.actions;
  return (
    <div className="flex max-w-4xl flex-col gap-4 px-4 pt-5 pb-8 @4xl/admin:px-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-xl/7 font-semibold tracking-tight wrap-anywhere">{title}</h1>
        <p className="text-muted-foreground">{t.actionsHint}</p>
      </header>
      <ActionList actions={actions} onStart={({ name }) => open({ kind: 'action', action: name })} />
      <ActionPanels actions={actions} page="" name="" title={title} />
    </div>
  );
}
