import { useMemo, useRef, useState } from 'react';
import type { ApiAnswer, Resource, ResourceAction } from '~/shared/api';
import { useText } from '~/shared/lib/language';
import { Button } from '~/shared/ui/button';
import { Confirm } from '~/shared/ui/confirm';
import { FieldGroup } from '~/shared/ui/field';
import { Markdown } from '~/shared/ui/markdown';
import { Panel } from '~/shared/ui/panel';
import { useToastManager } from '~/shared/ui/toast';
import { type FieldText, isFieldEmpty, readFieldText, ValueField, writeFieldText } from '~/shared/ui/value-field';
import { RequestError } from '~/features/connection';
import { BodyForm } from './BodyForm';
import { FormFooter } from './FormFooter';
import { describeForm, describesNoFields } from './formSchema';
import { LeaveGuard } from './LeaveGuard';
import { SendProblem } from './SendProblem';
import { useChange } from './useChange';

interface ActionPanelProps {
  resource: Resource;
  action: ResourceAction;
  page: string;
  record?: Record<string, unknown>;
  name: string;
  onClose: () => void;
}

export function ActionPanel({ resource, action, page, record, name, onClose }: ActionPanelProps) {
  const t = useText();
  const toasts = useToastManager();
  const { operation, title } = action;
  const hasChanges = useRef(false);
  const [answer, setAnswer] = useState<ApiAnswer>();
  const form = useMemo(() => describeForm(operation, resource), [operation, resource]);
  const asked = operation.parameters.filter((parameter) => parameter.in === 'query');
  const [texts, setTexts] = useState(() => asked.map(({ name: parameter, schema }) => writeFieldText(schema, action.query[parameter] ?? schema.default)));
  const [problems, setProblems] = useState<(string | undefined)[]>([]);
  const run = useChange({ resource, page, record }, action, (given) => {
    hasChanges.current = false;
    toasts.add({ type: 'success', title: t.ran(title) });
    if (given.body !== undefined && given.body !== null && given.body !== '') setAnswer(given);
    else onClose();
  });

  if (answer) {
    return (
      <Panel title={t.ran(title)} isOpen onClose={onClose}>
        <div className="flex flex-col items-start gap-4">
          <h3 className="font-medium">{t.answerOfAction}</h3>
          <pre className="w-full overflow-x-auto whitespace-pre-wrap rounded-lg border bg-muted p-3 font-mono text-xs">{typeof answer.body === 'string' ? answer.body : JSON.stringify(answer.body, null, 2)}</pre>
          <Button onClick={onClose}>{t.done}</Button>
        </div>
      </Panel>
    );
  }

  const question = t.runQuestion(title, name);
  if (asked.length === 0 && describesNoFields(form)) {
    const send = () => run.mutate({ body: operation.requestBody && {} });
    return (
      <Confirm isOpen title={question} description={<Markdown text={operation.description ?? t.runHint} className="max-h-48 overflow-y-auto text-left" />} confirm={t.run} isWorking={run.isPending} onConfirm={send} onCancel={onClose}>
        {run.error && <RequestError error={run.error} onRetry={send} />}
      </Confirm>
    );
  }

  const submit = (body: unknown) => {
    const found = asked.map(({ name: parameter, required, schema }, index) => problemOf(texts[index], () => readFieldText(schema, texts[index]), required ? t.fillIn(parameter) : undefined, t.jsonInvalid));
    setProblems(found);
    if (found.some(Boolean)) return;
    const given = asked.flatMap(({ name: parameter, schema }, index) => (isFieldEmpty(texts[index]) ? [] : [[parameter, readFieldText(schema, texts[index])]]));
    run.mutate({ query: Object.fromEntries(given), body: operation.requestBody ? (body ?? {}) : undefined });
  };

  return (
    <Panel title={question} description={operation.summary === title ? undefined : operation.summary} isOpen onClose={onClose}>
      <SendProblem error={run.error} onRetry={() => run.mutate(run.variables!)} />
      {asked.length > 0 && (
        <FieldGroup className="mb-6">
          {asked.map((parameter, index) => (
            <ValueField
              key={parameter.name}
              {...parameter}
              value={texts[index]}
              problem={problems[index]}
              onChange={(value) => {
                hasChanges.current = true;
                setTexts(texts.with(index, value));
              }}
            />
          ))}
        </FieldGroup>
      )}
      <BodyForm form={form} problem={run.error} onChange={() => (hasChanges.current = true)} onSubmit={submit}>
        <FormFooter submit={t.run} isSending={run.isPending} onCancel={onClose} />
      </BodyForm>
      <LeaveGuard hasChanges={hasChanges} />
    </Panel>
  );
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
