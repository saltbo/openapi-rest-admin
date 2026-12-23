import { useMemo, useRef, useState } from 'react';
import { type ApiOperation, recordParametersOf, type Resource } from '~/shared/api';
import { useText } from '~/shared/lib/language';
import { Alert, AlertDescription, AlertTitle } from '~/shared/ui/alert';
import { Panel } from '~/shared/ui/panel';
import { useToastManager } from '~/shared/ui/toast';
import { BodyForm } from './BodyForm';
import { FormFooter } from './FormFooter';
import { acceptedPart, changedPart, describeForm } from './formSchema';
import { LeaveGuard } from './LeaveGuard';
import { RequestLine } from './RequestLine';
import { SendProblem } from './SendProblem';
import { useChange } from './useChange';

type Raw = Record<string, unknown>;

interface EditPanelProps {
  resource: Resource;
  page: string;
  record: Raw;
  name: string;
  role?: 'update' | 'replace';
  title?: string;
  query?: Raw;
  onClose: () => void;
}

export const takesValues = (operation: ApiOperation | undefined) => Object.keys(operation?.requestBody?.form.properties ?? {}).length > 0;

export function editRoleOf({ operations: { update, replace } }: Resource): 'update' | 'replace' {
  if (!update) return 'replace';
  return !takesValues(update) && replace && takesValues(replace) ? 'replace' : 'update';
}

export function EditPanel({ resource, page, record, name, role = editRoleOf(resource), title, query, onClose }: EditPanelProps) {
  const t = useText();
  const toasts = useToastManager();
  const hasChanges = useRef(false);
  const [isUnchanged, setIsUnchanged] = useState(false);
  const operation = resource.operations[role]!;
  const [{ values: before, unfit }] = useState(() => acceptedPart(operation, record));
  const identifying = resource.identifier.recognized ? resource.identifier.at[0] : undefined;
  const form = useMemo(() => describeForm(operation, resource, { fixed: identifying ? [identifying] : [] }), [operation, resource, identifying]);
  const [initial] = useState(() => (form.fields.length > 0 ? pick(before, form.fields) : before));
  const save = useChange({ resource, page, record }, role, () => {
    hasChanges.current = false;
    toasts.add({ type: 'success', title: t.saved });
    onClose();
  });

  const submit = (value: unknown) => {
    const entered = value as Raw;
    if (form.fields.length === 0) return save.mutate({ query, body: value });
    const changed = changedPart(operation, initial, entered);
    if (Object.keys(changed).length === 0) return setIsUnchanged(true);
    const hidden = Object.fromEntries(Object.entries(before).filter(([field]) => !form.fields.includes(field)));
    const isNamedInBody = identifying && recordParametersOf(resource.id, operation.path).length === 0;
    if (role === 'replace') return save.mutate({ query, body: { ...hidden, ...entered } });
    save.mutate({ query, body: { ...(isNamedInBody && { [identifying]: record[identifying] }), ...changed } });
  };

  return (
    <Panel title={title ?? t.editRecordOf(name)} description={operation.summary} isOpen onClose={onClose}>
      <SendProblem error={save.error} onRetry={() => save.mutate(save.variables!)} />
      {unfit.length > 0 && (
        <Alert className="mb-4">
          <AlertTitle>{t.valuesNotFilledIn}</AlertTitle>
          <AlertDescription>
            <p>{role === 'replace' ? t.lostUnlessFilledIn : t.keptUnlessFilledIn}</p>
            <ul className="mt-1 list-disc pl-5 font-mono text-xs break-all">
              {unfit.map((field) => (
                <li key={field}>{field}</li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      )}
      <BodyForm
        form={form}
        initial={initial}
        problem={save.error}
        onChange={() => {
          hasChanges.current = true;
          setIsUnchanged(false);
        }}
        onSubmit={submit}
      >
        <div className="pt-5 pb-4">
          <RequestLine resource={resource} page={page} record={record} use={role} />
        </div>
        <FormFooter submit={t.save} isSending={save.isPending} note={isUnchanged ? t.nothingChanged : undefined} onCancel={onClose} />
      </BodyForm>
      <LeaveGuard hasChanges={hasChanges} />
    </Panel>
  );
}

function pick(value: Raw, names: string[]): Raw {
  return Object.fromEntries(Object.entries(value).filter(([name]) => names.includes(name)));
}
