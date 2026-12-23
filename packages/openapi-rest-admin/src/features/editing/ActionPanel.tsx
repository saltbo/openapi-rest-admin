import { useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronRightIcon } from 'lucide-react';
import { type ApiParameter, PathParamResolver, prepareRequest, type Resource, type ResourceAction, type Schema, useApi } from '~/shared/api';
import { useText } from '~/shared/lib/language';
import { Button } from '~/shared/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '~/shared/ui/collapsible';
import { Confirm } from '~/shared/ui/confirm';
import { useNameOf } from '~/shared/ui/field-name';
import { FieldGroup } from '~/shared/ui/field';
import { Markdown } from '~/shared/ui/markdown';
import { Panel } from '~/shared/ui/panel';
import { Skeleton } from '~/shared/ui/skeleton';
import { useToastManager } from '~/shared/ui/toast';
import { type FieldText, isFieldEmpty, readFieldText, ValueField, writeFieldText } from '~/shared/ui/value-field';
import { RequestError } from '~/features/connection';
import { AnswerPanel, isEmptyAnswer } from './AnswerPanel';
import { BodyForm } from './BodyForm';
import { ConfirmAll } from './ConfirmAll';
import { EditPanel } from './EditPanel';
import { FormFooter } from './FormFooter';
import { describeForm, describesNoFields } from './formSchema';
import { LeaveGuard } from './LeaveGuard';
import { RequestLine } from './RequestLine';
import { secretsIn } from './secretsIn';
import { SendProblem } from './SendProblem';
import { type Change, useChange } from './useChange';
import type { GivenValue } from './valuesGivenOnce';

interface ActionPanelProps {
  resource?: Resource;
  action: ResourceAction;
  page: string;
  record?: Record<string, unknown>;
  name: string;
  onClose: () => void;
}

export function ActionPanel(props: ActionPanelProps) {
  const { parser } = useApi();
  const { operation, asks, reachesAll } = props.action;
  const replaced = parser.getResources().find(({ kind, operations }) => kind === 'object' && operations.replace === operation);
  if (replaced && asks.length === 0 && !reachesAll) return <ReplacePanel {...props} replaced={replaced} />;
  return <RunPanel {...props} />;
}

function ReplacePanel({ resource, replaced, action, page, record, name, onClose }: ActionPanelProps & { replaced: Resource }) {
  const t = useText();
  const { client, version } = useApi();
  const { path } = prepareRequest(resource, action, page, resource?.identifier.recognized ? record : undefined).options;
  const address = PathParamResolver.buildPath(action.operation.path, path);
  const title = t.runQuestion(action.title, name);
  const current = useQuery({
    queryKey: ['replaced', replaced.id, address, version],
    gcTime: 0,
    staleTime: Number.POSITIVE_INFINITY,
    queryFn: async () => {
      const { operation, options } = prepareRequest(replaced, 'read', address);
      return ((await client.read(replaced, operation, options)) ?? {}) as Record<string, unknown>;
    },
  });
  if (current.data) {
    return <EditPanel resource={replaced} page={address} record={current.data} name={name} role="replace" title={title} query={action.query} onClose={onClose} />;
  }
  return (
    <Panel title={title} description={action.operation.summary} isOpen onClose={onClose}>
      {current.error ? <RequestError error={current.error} onRetry={() => void current.refetch()} /> : <Skeleton role="status" aria-label={t.loading} className="h-24" />}
    </Panel>
  );
}

function RunPanel({ resource, action, page, record, name, onClose }: ActionPanelProps) {
  const t = useText();
  const toasts = useToastManager();
  const { knownValues } = useApi();
  const { operation, title, reachesAll } = action;
  const nameOf = useNameOf();
  const hasChanges = useRef(false);
  const [answer, setAnswer] = useState<{ body: unknown; secrets: GivenValue[] }>();
  const [unconfirmed, setUnconfirmed] = useState<Change>();
  const form = useMemo(() => describeForm(operation, resource), [operation, resource]);
  const asked = useMemo(() => askedValues(action), [action]);
  const placeOf = (parameter: string) => operation.path.slice(0, operation.path.indexOf(`{${parameter}}`) + parameter.length + 2);
  const [texts, setTexts] = useState(() =>
    asked.map(({ name: parameter, in: place, schema }) =>
      writeFieldText(schema, place === 'path' ? knownValues.get(placeOf(parameter)) : (action.query[parameter] ?? schema.default)),
    ),
  );
  const [problems, setProblems] = useState<(string | undefined)[]>([]);
  const [showsOptions, setShowsOptions] = useState(false);
  const run = useChange({ resource, page, record }, action, ({ body }, { body: sent }) => {
    hasChanges.current = false;
    toasts.add({ type: 'success', title: t.ran(title) });
    if (isEmptyAnswer(body)) onClose();
    else setAnswer({ body, secrets: secretsIn(body, sent) });
  });

  if (answer) {
    return <AnswerPanel title={t.ran(title)} answer={answer.body} given={answer.secrets} onClose={onClose} />;
  }

  const question = t.runQuestion(title, name);
  if (asked.length === 0 && describesNoFields(form)) {
    const send = () => run.mutate({ body: operation.requestBody && {} });
    const problem = run.error && <RequestError error={run.error} onRetry={send} />;
    if (reachesAll) {
      return (
        <ConfirmAll resource={resource} action={action} page={page} record={record} name={name} isWorking={run.isPending} onConfirm={send} onCancel={onClose}>
          {problem}
        </ConfirmAll>
      );
    }
    return (
      <Confirm
        isOpen
        title={question}
        description={
          <div className="flex flex-col gap-2">
            <Markdown text={operation.description ?? t.runHint} className="max-h-48 overflow-y-auto text-left" />
            <RequestLine resource={resource} page={page} record={record} use={action} />
          </div>
        }
        confirm={t.run}
        isDestructive={operation.method === 'DELETE'}
        isWorking={run.isPending}
        onConfirm={send}
        onCancel={onClose}
      >
        {problem}
      </Confirm>
    );
  }

  const given = (wanted: 'path' | 'query') =>
    Object.fromEntries(asked.flatMap(({ name: parameter, in: place, schema }, index) => (place === wanted && isReadable(schema, texts[index]) ? [[parameter, readFieldText(schema, texts[index])]] : [])));
  const addressed = { path: Object.fromEntries(Object.entries(given('path')).map(([parameter, value]) => [parameter, String(value)])), query: given('query') };

  const isOption = ({ in: place, required }: ApiParameter) => place === 'query' && !required && !describesNoFields(form);
  const inputs = (wanted: (parameter: ApiParameter) => boolean) =>
    asked.flatMap((parameter, index) =>
      wanted(parameter)
        ? [
            <ValueField
              key={`${parameter.in} ${parameter.name}`}
              {...parameter}
              value={texts[index]}
              problem={problems[index]}
              onChange={(value) => {
                hasChanges.current = true;
                setTexts(texts.with(index, value));
              }}
            />,
          ]
        : [],
    );
  const needed = inputs((parameter) => !isOption(parameter));
  const options = inputs(isOption);

  const submit = (body: unknown) => {
    const found = asked.map(({ name: parameter, required, schema }, index) => problemOf(texts[index], () => readFieldText(schema, texts[index]), required ? t.fillIn(nameOf(parameter)) : undefined, t.jsonInvalid));
    setProblems(found);
    if (found.some((problem, index) => problem && isOption(asked[index]))) setShowsOptions(true);
    if (found.some(Boolean)) return;
    const { path, query } = addressed;
    for (const [parameter, value] of Object.entries(path)) knownValues.set(placeOf(parameter), value);
    const nothing = ['string', 'array'].includes(String(operation.requestBody?.form.type)) ? undefined : {};
    const change = { path, query, body: operation.requestBody ? (body ?? nothing) : undefined };
    if (reachesAll) setUnconfirmed(change);
    else run.mutate(change);
  };

  return (
    <Panel title={question} description={operation.summary === title ? undefined : operation.summary} isOpen onClose={onClose}>
      <SendProblem error={run.error} onRetry={() => run.mutate(run.variables!)} />
      {needed.length > 0 && <FieldGroup className="mb-6">{needed}</FieldGroup>}
      <BodyForm form={form} problem={run.error} onChange={() => (hasChanges.current = true)} onSubmit={submit}>
        {options.length > 0 && (
          <Collapsible open={showsOptions} onOpenChange={setShowsOptions} className="mt-6">
            <CollapsibleTrigger render={<Button type="button" variant="ghost" className="group/trigger -ml-2.5 text-muted-foreground" />}>
              <ChevronRightIcon data-icon="inline-start" className="transition-transform group-aria-expanded/trigger:rotate-90" />
              {t.options} ({options.length})
            </CollapsibleTrigger>
            <CollapsibleContent>
              <FieldGroup className="pt-3">{options}</FieldGroup>
            </CollapsibleContent>
          </Collapsible>
        )}
        <RequestLine resource={resource} page={page} record={record} use={action} change={addressed} />
        <FormFooter submit={reachesAll ? t.goOn : t.run} isSending={run.isPending} onCancel={onClose} />
      </BodyForm>
      {unconfirmed && (
        <ConfirmAll
          resource={resource}
          action={action}
          page={page}
          record={record}
          change={unconfirmed}
          name={name}
          isWorking={run.isPending}
          onConfirm={() => run.mutate(unconfirmed, { onError: () => setUnconfirmed(undefined) })}
          onCancel={() => setUnconfirmed(undefined)}
        />
      )}
      <LeaveGuard hasChanges={hasChanges} />
    </Panel>
  );
}

function askedValues({ operation, asks }: ResourceAction): ApiParameter[] {
  const inAddress = asks.map((name): ApiParameter => {
    const declared = operation.parameters.find((parameter) => parameter.in === 'path' && parameter.name === name);
    return { ...declared, name, in: 'path', required: true, schema: declared?.schema ?? {} };
  });
  return [...inAddress, ...operation.parameters.filter((parameter) => parameter.in === 'query')];
}

function isReadable(schema: Schema, text: FieldText): boolean {
  return problemOf(text, () => readFieldText(schema, text), 'empty', 'invalid') === undefined;
}

function problemOf(text: FieldText, read: () => unknown, whenEmpty: string | undefined, whenInvalid: string): string | undefined {
  if (isFieldEmpty(text)) return whenEmpty;
  try {
    read();
    return undefined;
  } catch {
    return whenInvalid;
  }
}
