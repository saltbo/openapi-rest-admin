import type { Resource } from '~/shared/api';
import { useText } from '~/shared/lib/language';
import { RequestError } from '~/features/connection';
import { Confirm } from '~/shared/ui/confirm';
import { useToastManager } from '~/shared/ui/toast';
import { RequestLine } from './RequestLine';
import { useChange } from './useChange';

interface DeleteDialogProps {
  resource: Resource;
  page: string;
  record?: Record<string, unknown>;
  name: string;
  onDeleted: () => void;
  onClose: () => void;
}

export function DeleteDialog({ resource, page, record, name, onDeleted, onClose }: DeleteDialogProps) {
  const t = useText();
  const toasts = useToastManager();
  const isObject = resource.kind === 'object';
  const remove = useChange({ resource, page, record }, 'delete', () => {
    toasts.add({ type: 'success', title: isObject ? t.objectDeleted : t.deleted });
    onDeleted();
  });
  return (
    <Confirm
      isOpen
      title={t.deleteQuestion(name)}
      description={
        <div className="flex flex-col gap-2">
          <p>{isObject ? [resource.operations.delete!.summary?.replace(/\.?\s*$/, '.'), t.deleteObjectHint].filter(Boolean).join(' ') : t.deleteHint}</p>
          <RequestLine resource={resource} page={page} record={record} use="delete" />
        </div>
      }
      confirm={t.deleteRecord}
      isDestructive
      isWorking={remove.isPending}
      onConfirm={() => remove.mutate({})}
      onCancel={onClose}
    >
      {remove.error && <RequestError error={remove.error} onRetry={() => remove.mutate({})} />}
    </Confirm>
  );
}
