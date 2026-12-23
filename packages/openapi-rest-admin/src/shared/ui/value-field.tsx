import { useId } from 'react';
import type { Schema } from '~/shared/api';
import { useText } from '~/shared/lib/language';
import { namesPassword } from '~/shared/lib/secrets';
import { Checkbox } from './checkbox';
import { Field, FieldContent, FieldDescription, FieldError, FieldLabel, FieldLegend, FieldSet } from './field';
import { Input } from './input';
import { Markdown } from './markdown';
import { NativeSelect, NativeSelectOption } from './native-select';
import { Textarea } from './textarea';

export const FIELD_ROW = 'gap-1.5 @md/field-group:grid @md/field-group:grid-cols-[10rem_minmax(0,1fr)] @md/field-group:items-start @md/field-group:gap-x-4';
export const FIELD_SIDE = 'flex flex-col gap-1 @md/field-group:col-start-2';
export const HINT = 'line-clamp-2 text-xs text-muted-foreground';

export type FieldText = string | string[];

export interface ValueFieldProps {
  name: string;
  schema: Schema;
  description?: string;
  required?: boolean;
  value: FieldText;
  problem?: string;
  onChange: (value: FieldText) => void;
}

const itemsOf = (schema: Schema) => (schema.type === 'array' ? (schema.items as Schema | undefined) : undefined);
const isJson = (schema: Schema) => schema.type === 'object';

export function readFieldText(schema: Schema, text: FieldText): unknown {
  if (Array.isArray(text)) return text.map((item) => item.trim()).filter(Boolean);
  return isJson(schema) ? JSON.parse(text) : text.trim();
}

export function writeFieldText(schema: Schema, value: unknown): FieldText {
  if (schema.type === 'array') return value === undefined || value === null ? [] : [value].flat().map(String);
  if (value === undefined || value === null) return '';
  return typeof value === 'object' ? JSON.stringify(value) : String(value);
}

export function isFieldEmpty(text: FieldText | undefined): boolean {
  return text === undefined || [text].flat().every((item) => item.trim() === '');
}

export function ValueField({ name, schema, description, required = false, value, problem, onChange }: ValueFieldProps) {
  const id = useId();
  const t = useText();
  const items = itemsOf(schema);
  const choices = (items ?? schema).enum ?? (schema.type === 'boolean' ? [true, false] : undefined);
  const notes = [schema.type === 'array' && !choices && t.oneValuePerLine, isJson(schema) && t.jsonHint].filter(Boolean).join(' ');
  const shared = {
    id,
    'aria-invalid': problem ? true : undefined,
    'aria-required': required || undefined,
    'aria-describedby': description || notes || problem ? `${id}-hint` : undefined,
  };

  if (items && choices) {
    const chosen = [value].flat();
    return (
      <FieldSet aria-describedby={shared['aria-describedby']}>
        <FieldLegend variant="label">{name}</FieldLegend>
        {choices.map(String).map((choice) => (
          <Field key={choice} orientation="horizontal">
            <Checkbox
              id={`${id}-${choice}`}
              checked={chosen.includes(choice)}
              onCheckedChange={(checked) => onChange(checked ? [...chosen, choice] : chosen.filter((other) => other !== choice))}
            />
            <FieldLabel htmlFor={`${id}-${choice}`} className="font-normal">
              {choice}
            </FieldLabel>
          </Field>
        ))}
        <Hint id={`${id}-hint`} description={description} notes={notes} problem={problem} />
      </FieldSet>
    );
  }

  return (
    <Field data-invalid={problem ? true : undefined} className={FIELD_ROW}>
      <FieldLabel htmlFor={id} className="wrap-anywhere @md/field-group:pt-1.5">{name}</FieldLabel>
      {choices ? (
        <NativeSelect {...shared} className="w-full" value={String(value)} onChange={(event) => onChange(event.target.value)}>
          <NativeSelectOption value="">{t.notChosen}</NativeSelectOption>
          {choices.map(String).map((choice) => (
            <NativeSelectOption key={choice} value={choice}>
              {choice}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      ) : schema.type === 'array' ? (
        <Textarea {...shared} rows={3} value={[value].flat().join('\n')} onChange={(event) => onChange(event.target.value === '' ? [] : event.target.value.split('\n'))} />
      ) : isJson(schema) ? (
        <Textarea {...shared} rows={3} className="font-mono" value={String(value)} onChange={(event) => onChange(event.target.value)} />
      ) : (
        <Input {...shared} type={namesPassword(name) ? 'password' : inputTypeOf(schema)} step="any" autoComplete="off" value={String(value)} onChange={(event) => onChange(event.target.value)} />
      )}
      <Hint id={`${id}-hint`} description={description} notes={notes} problem={problem} />
    </Field>
  );
}

function Hint({ id, description, notes, problem }: { id: string; description?: string; notes: string; problem?: string }) {
  if (!description && !notes && !problem) return null;
  return (
    <FieldContent id={id} className="@md/field-group:col-start-2">
      {description && <Markdown text={description} className={HINT} />}
      {notes && <FieldDescription className="text-xs">{notes}</FieldDescription>}
      {problem && <FieldError>{problem}</FieldError>}
    </FieldContent>
  );
}

function inputTypeOf({ type, format }: Schema): string {
  if (type === 'integer' || type === 'number') return 'number';
  return format === 'date' ? 'date' : 'text';
}
