import { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { prepareRequest, recordPage, type Resource, useApi } from '~/shared/api';
import { useText } from '~/shared/lib/language';
import { titleOf } from '~/shared/lib/names';
import { Panel } from '~/shared/ui/panel';
import { useToastManager } from '~/shared/ui/toast';
import { BodyForm } from './BodyForm';
import { FormFooter } from './FormFooter';
import { describeForm, describesNoFields } from './formSchema';
import { GivenOnce } from './GivenOnce';
import { LeaveGuard } from './LeaveGuard';
import { SendProblem } from './SendProblem';
import { useChange } from './useChange';
import { type GivenValue, valuesGivenOnce } from './valuesGivenOnce';

interface CreatePanelProps {
  resource: Resource;
  page: string;
  onClose: () => void;
}

export function CreatePanel({ resource, page, onClose }: CreatePanelProps) {
  const t = useText();
  const navigate = useNavigate();
  const toasts = useToastManager();
  const { client, pageOf } = useApi();
  const hasChanges = useRef(false);
  const operation = resource.operations.create!;
  const form = useMemo(() => describeForm(operation, resource), [operation, resource]);
  const [given, setGiven] = useState<GivenValue[]>([]);
  const readAgain = async (address: string) => {
    try {
      const { operation: read, options } = prepareRequest(resource, 'read', address);
      return { answer: (await client.send(read, options)).body };
    } catch {
      return { answer: undefined };
    }
  };
  const create = useChange({ resource, page }, 'create', async ({ body }, { body: sent }) => {
    const address = addressOfCreated(resource, page, body);
    const once = valuesGivenOnce(resource, { sent, answer: body, ...(address && { readAgain: await readAgain(address) }) });
    hasChanges.current = false;
    toasts.add({
      type: 'success',
      title: t.created,
      ...(address && { actionProps: { children: t.open, onClick: () => void navigate(pageOf(address)) } }),
    });
    if (once.length > 0) setGiven(once);
    else onClose();
  });

  const close = () => {
    if (!create.isPending) onClose();
  };

  if (given.length > 0) return <GivenOnce title={t.created} values={given} onClose={onClose} />;

  return (
    <Panel title={t.newRecordOf(titleOf(resource.name))} description={operation.summary} isOpen onClose={close}>
      <SendProblem error={create.error} onRetry={() => create.mutate(create.variables!)} />
      {describesNoFields(form) && <p className="text-muted-foreground">{t.noFields}</p>}
      <BodyForm
        form={form}
        problem={create.error}
        onChange={() => (hasChanges.current = true)}
        onSubmit={(body) => create.mutate({ body: operation.requestBody ? (body ?? {}) : undefined })}
      >
        <FormFooter submit={t.create} isSending={create.isPending} onCancel={close} />
      </BodyForm>
      <LeaveGuard hasChanges={hasChanges} />
    </Panel>
  );
}

function addressOfCreated(resource: Resource, page: string, body: unknown): string | null {
  const { identifier, recordAddress, recordAt } = resource;
  if (!recordAddress || !identifier.recognized) return null;
  const record = (recordAt ?? []).reduce<any>((node, field) => node?.[field], body);
  const value = identifier.at.reduce<any>((node, field) => node?.[field], record);
  return value === undefined || value === null ? null : recordPage(resource, page, record);
}
