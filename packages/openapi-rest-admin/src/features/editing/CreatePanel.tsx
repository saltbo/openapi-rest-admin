import { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { hasList, prepareRequest, recordPageOf, type Resource, useApi, valueAt } from '~/shared/api';
import { useText } from '~/shared/lib/language';
import { Panel } from '~/shared/ui/panel';
import { useToastManager } from '~/shared/ui/toast';
import { AnswerPanel, isEmptyAnswer } from './AnswerPanel';
import { BodyForm } from './BodyForm';
import { FormFooter } from './FormFooter';
import { describeForm, describesNoFields } from './formSchema';
import { GivenOnce } from './GivenOnce';
import { LeaveGuard } from './LeaveGuard';
import { RequestLine } from './RequestLine';
import { SendProblem } from './SendProblem';
import { useChange } from './useChange';
import { type GivenValue, valuesGivenOnce } from './valuesGivenOnce';

interface CreatePanelProps {
  resource: Resource;
  role?: 'create' | 'replace' | 'update';
  page: string;
  onClose: () => void;
}

export function CreatePanel({ resource, role = 'create', page, onClose }: CreatePanelProps) {
  const t = useText();
  const navigate = useNavigate();
  const toasts = useToastManager();
  const { client, pageOf } = useApi();
  const hasChanges = useRef(false);
  const operation = resource.operations[role]!;
  const form = useMemo(() => describeForm(operation, resource, { required: resource.requiredFields }), [operation, resource]);
  const [given, setGiven] = useState<GivenValue[]>([]);
  const [answer, setAnswer] = useState<unknown>();
  const createdAt = useRef<string>(undefined);
  const isObject = resource.kind === 'object';
  const isUnlisted = !isObject && !hasList(resource);
  const finish = () => {
    if (createdAt.current) void navigate(createdAt.current, { replace: true });
    else onClose();
  };
  const readAgain = async (address: string) => {
    try {
      const { operation: read, options } = prepareRequest(resource, 'read', address);
      return { answer: (await client.send(read, options)).body };
    } catch {
      return { answer: undefined };
    }
  };
  const create = useChange({ resource, page }, role, async ({ body }, { body: sent }) => {
    const address = isObject ? page : addressOfCreated(resource, page, { answer: body, sent });
    const once = valuesGivenOnce(resource, { sent, answer: body, ...(address && { readAgain: await readAgain(address) }) });
    hasChanges.current = false;
    toasts.add({
      type: 'success',
      title: isObject ? t.objectCreated : t.created,
      ...(address && !isObject && !isUnlisted && { actionProps: { children: t.open, onClick: () => void navigate(pageOf(address)) } }),
    });
    if (address && isUnlisted) createdAt.current = pageOf(address);
    if (once.length > 0) setGiven(once);
    else if (isUnlisted && !address && !isEmptyAnswer(body)) setAnswer(body);
    else finish();
  });

  const close = () => {
    if (!create.isPending) onClose();
  };

  if (given.length > 0) return <GivenOnce title={t.created} values={given} onClose={finish} />;
  if (answer !== undefined) return <AnswerPanel title={t.created} answer={answer} onClose={onClose} />;

  return (
    <Panel title={isObject ? t.createObject(resource.title) : t.newRecordOf(resource.title)} description={operation.summary} isOpen onClose={close}>
      <SendProblem error={create.error} onRetry={() => create.mutate(create.variables!)} />
      {describesNoFields(form) && <p className="text-muted-foreground">{t.noFields}</p>}
      <BodyForm
        form={form}
        problem={create.error}
        onChange={() => (hasChanges.current = true)}
        onSubmit={(body) => create.mutate({ body: operation.requestBody ? (body ?? {}) : undefined })}
      >
        <div className="pt-5 pb-4">
          <RequestLine resource={resource} page={page} use={role} />
        </div>
        <FormFooter submit={t.create} isSending={create.isPending} onCancel={close} />
      </BodyForm>
      <LeaveGuard hasChanges={hasChanges} />
    </Panel>
  );
}

function addressOfCreated(resource: Resource, page: string, { answer, sent }: { answer: unknown; sent: unknown }): string | null {
  const { identifier, recordAddress, recordAt } = resource;
  if (!recordAddress || !identifier.recognized) return null;
  const value = valueAt(valueAt(answer, recordAt ?? []), identifier.at) ?? valueAt(sent, identifier.at);
  return value === undefined || value === null ? null : recordPageOf(resource, page, String(value));
}
