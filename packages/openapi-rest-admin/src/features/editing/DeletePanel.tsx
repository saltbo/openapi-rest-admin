import { useMemo, useRef } from 'react';
import type { Resource } from '~/shared/api';
import { useText } from '~/shared/lib/language';
import { Panel } from '~/shared/ui/panel';
import { useToastManager } from '~/shared/ui/toast';
import { BodyForm } from './BodyForm';
import { FormFooter } from './FormFooter';
import { describeForm } from './formSchema';
import { LeaveGuard } from './LeaveGuard';
import { RequestLine } from './RequestLine';
import { SendProblem } from './SendProblem';
import { useChange } from './useChange';

interface DeletePanelProps {
  resource: Resource;
  page: string;
  record?: Record<string, unknown>;
  name: string;
  onDeleted: () => void;
  onClose: () => void;
}

export function DeletePanel({ resource, page, record, name, onDeleted, onClose }: DeletePanelProps) {
  const t = useText();
  const toasts = useToastManager();
  const hasChanges = useRef(false);
  const operation = resource.operations.delete!;
  const form = useMemo(() => describeForm(operation, resource), [operation, resource]);
  const remove = useChange({ resource, page, record }, 'delete', () => {
    hasChanges.current = false;
    toasts.add({ type: 'success', title: resource.kind === 'object' ? t.objectDeleted : t.deleted });
    onDeleted();
  });
  return (
    <Panel title={t.deleteQuestion(name)} description={operation.summary} isOpen onClose={onClose}>
      <SendProblem error={remove.error} onRetry={() => remove.mutate(remove.variables!)} />
      <BodyForm form={form} problem={remove.error} onChange={() => (hasChanges.current = true)} onSubmit={(body) => remove.mutate({ body: body ?? {} })}>
        <div className="pt-5 pb-4">
          <RequestLine resource={resource} page={page} record={record} use="delete" />
        </div>
        <FormFooter submit={t.deleteRecord} isSending={remove.isPending} onCancel={onClose} />
      </BodyForm>
      <LeaveGuard hasChanges={hasChanges} />
    </Panel>
  );
}
