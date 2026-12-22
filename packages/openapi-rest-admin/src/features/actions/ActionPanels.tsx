import { ActionPanel, usePanel } from '~/features/editing';
import type { Resource, ResourceAction } from '~/shared/api';
import { useText } from '~/shared/lib/language';
import { Panel } from '~/shared/ui/panel';
import { ActionList } from './ActionList';

interface ActionPanelsProps {
  resource?: Resource;
  actions: ResourceAction[];
  page: string;
  record?: Record<string, unknown>;
  name: string;
  title: string;
}

export function ActionPanels({ actions, title, ...target }: ActionPanelsProps) {
  const t = useText();
  const { panel, open, close } = usePanel();
  if (panel?.kind === 'actions' && actions.length > 0) {
    return (
      <Panel title={t.rowActions(title)} isOpen onClose={close}>
        <ActionList actions={actions} onStart={({ name }) => open({ kind: 'action', action: name, record: panel.record }, { replaces: true })} />
      </Panel>
    );
  }
  const action = panel?.kind === 'action' && actions.find(({ name }) => name === panel.action);
  return action ? <ActionPanel key={action.name} action={action} {...target} onClose={close} /> : null;
}
