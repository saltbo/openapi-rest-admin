import { usePanel } from '~/features/editing';
import type { ActionGroup } from '~/shared/api';
import { useText } from '~/shared/lib/language';
import { titleOfTag } from '~/shared/lib/names';
import { PageHeading } from '~/shared/ui/page-heading';
import { ActionList } from './ActionList';
import { ActionPanels } from './ActionPanels';

export function ActionGroupPage({ group: { tag, actions } }: { group: ActionGroup }) {
  const t = useText();
  const { open } = usePanel();
  const title = titleOfTag(tag) || t.actions;
  return (
    <div className="flex flex-col gap-5">
      <PageHeading title={title}>
        <p className="text-muted-foreground">{t.actionsHint}</p>
      </PageHeading>
      <div className="max-w-3xl rounded-2xl bg-background p-4 shadow-sheet @4xl/admin:p-6">
        <ActionList actions={actions} onStart={({ name }) => open({ kind: 'action', action: name })} />
      </div>
      <ActionPanels actions={actions} page="" name="" title={title} />
    </div>
  );
}
