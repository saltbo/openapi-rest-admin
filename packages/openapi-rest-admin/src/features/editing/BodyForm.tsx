import Form from '@rjsf/core';
import { type ErrorSchema, type RJSFValidationError, TranslatableString } from '@rjsf/utils';
import { type ReactNode, useId, useMemo, useRef, useState } from 'react';
import { ApiError, type ErrorDetail } from '~/shared/api';
import { type Dictionary, useText } from '~/shared/lib/language';
import type { FormDescription } from './formSchema';
import { templates } from './theme/templates';
import { fields, type FormContext, widgets } from './theme/widgets';
import { validator } from './validator';

interface BodyFormProps {
  form: FormDescription;
  initial?: unknown;
  problem?: Error | null;
  onChange: () => void;
  onSubmit: (value: unknown) => void;
  children: ReactNode;
}

export function BodyForm({ form, initial, problem, onChange, onSubmit, children }: BodyFormProps) {
  const t = useText();
  const id = useId();
  const [value, setValue] = useState(initial);
  const started = useRef(false);
  const [context] = useState<FormContext>(() => ({ unreadable: new Map() }));
  const hasInitial = initial !== undefined;
  const schema = useMemo(() => (form.schema.type === 'object' || form.schema.title ? form.schema : { ...form.schema, title: t.content }), [form, t]);

  return (
    <Form
      className="flex flex-1 flex-col"
      schema={schema}
      uiSchema={form.uiSchema}
      formData={value}
      validator={validator}
      templates={templates}
      widgets={widgets}
      fields={fields}
      formContext={context}
      customValidate={(_, errors) => {
        for (const path of context.unreadable.values()) path.reduce<any>((node, key) => node?.[key], errors)?.addError(t.jsonInvalid);
        return errors;
      }}
      idPrefix={`form${id}`}
      noHtml5Validate
      showErrorList={false}
      focusOnFirstError
      useFallbackUiForUnsupportedType
      removeEmptyOptionalObjects
      extraErrors={problem ? errorsByField(problem, form.fields) : undefined}
      experimental_defaultFormStateBehavior={{
        emptyObjectFields: hasInitial ? 'skipDefaults' : 'populateRequiredDefaults',
        arrayMinItems: { populate: hasInitial ? 'never' : 'requiredOnly' },
      }}
      transformErrors={(errors) => errors.map((error) => ({ ...error, message: explain(error, t) }))}
      translateString={(key, params = []) => translate(key, params, t)}
      onChange={({ formData }, changedField) => {
        setValue(formData);
        if (changedField !== undefined || started.current) onChange();
        started.current = true;
      }}
      onError={() => {}}
      onSubmit={({ formData }) => onSubmit(formData)}
    >
      {children}
    </Form>
  );
}

function errorsByField(error: Error, names: string[]): ErrorSchema {
  const errors: Record<string, { __errors: string[] }> = {};
  for (const detail of error instanceof ApiError ? error.details : []) {
    const name = fieldOf(detail, names);
    if (name) errors[name] = { __errors: [...(errors[name]?.__errors ?? []), detail.message] };
  }
  return errors as ErrorSchema;
}

function fieldOf({ at }: ErrorDetail, names: string[]): string | undefined {
  return at
    ?.split(/[./[\]#]+/)
    .filter((part) => part && part !== 'body')
    .slice(0, 1)
    .find((part) => names.includes(part));
}

function explain({ name, params = {}, message = '' }: RJSFValidationError, t: Dictionary): string {
  const { problems } = t;
  if (name === 'required') return problems.required;
  if (name === 'type') return params.type === 'null' ? message : problems.type(String([params.type].flat().filter((type) => type !== 'null')));
  if (name === 'format') return problems.format(params.format);
  if (name === 'minLength') return params.limit === 1 ? problems.required : problems.minLength(params.limit);
  if (name === 'maxLength') return problems.maxLength(params.limit);
  if (name && ['minimum', 'maximum', 'exclusiveMinimum', 'exclusiveMaximum'].includes(name)) return problems.minimum(`${params.comparison} ${params.limit}`);
  if (name === 'pattern') return problems.pattern(params.pattern);
  if (name === 'minItems') return problems.minItems(params.limit);
  if (name === 'maxItems') return problems.maxItems(params.limit);
  if (name === 'enum') return problems.enum;
  return message;
}

function translate(key: TranslatableString, params: string[], t: Dictionary): string {
  if (key === TranslatableString.OptionPrefix) return t.optionNumber(Number(params[0]));
  if (key === TranslatableString.TitleOptionPrefix) return t.optionNumber(Number(params[1]));
  if (key === TranslatableString.NewStringDefault) return '';
  if (key === TranslatableString.Type) return t.option;
  return params.reduce((text, param, index) => text.replace(`%${index + 1}`, param), key as string);
}

