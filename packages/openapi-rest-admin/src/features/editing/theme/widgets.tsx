import { enumOptionsIndexForValue, enumOptionsValueForIndex, type ErrorSchema, type FieldPathId, type FieldProps, type RegistryFieldsType, type RegistryWidgetsType, type WidgetProps } from '@rjsf/utils';
import { useEffect, useState } from 'react';
import { useText } from '~/shared/lib/language';
import { Checkbox } from '~/shared/ui/checkbox';
import { Field, FieldDescription, FieldLabel } from '~/shared/ui/field';
import { Input } from '~/shared/ui/input';
import { Markdown } from '~/shared/ui/markdown';
import { NativeSelect, NativeSelectOption } from '~/shared/ui/native-select';
import { Textarea } from '~/shared/ui/textarea';

export interface FormContext {
  unreadable: Map<string, FieldPathId['path']>;
}

const describe = ({ id, required, rawErrors = [] }: WidgetProps) => ({
  id,
  'aria-required': required || undefined,
  'aria-invalid': rawErrors.length > 0 || undefined,
  'aria-describedby': `${id}__hint`,
});

function CheckboxWidget(props: WidgetProps) {
  const t = useText();
  const { value, onChange, disabled, readonly, options } = props;
  return (
    <NativeSelect
      {...describe(props)}
      className="w-full"
      value={value === undefined || value === null ? '' : String(value)}
      disabled={disabled || readonly}
      onChange={(event) => onChange(event.target.value === '' ? options.emptyValue : event.target.value === 'true')}
    >
      <NativeSelectOption value="">{t.notChosen}</NativeSelectOption>
      <NativeSelectOption value="true">{t.yes}</NativeSelectOption>
      <NativeSelectOption value="false">{t.no}</NativeSelectOption>
    </NativeSelect>
  );
}

function SelectWidget(props: WidgetProps) {
  const t = useText();
  const { value, onChange, disabled, readonly, options, multiple } = props;
  const { enumOptions = [], emptyValue } = options;
  if (multiple) return <CheckboxesWidget {...props} />;
  const chosen = enumOptionsIndexForValue(value, enumOptions);
  return (
    <NativeSelect
      {...describe(props)}
      aria-label={props.label}
      className="w-full"
      value={chosen === undefined ? '' : String(chosen)}
      disabled={disabled || readonly}
      onChange={(event) => onChange(enumOptionsValueForIndex(event.target.value, enumOptions, emptyValue))}
    >
      <NativeSelectOption value="">{t.notChosen}</NativeSelectOption>
      {enumOptions.map(({ label, value: option }, index) => (
        <NativeSelectOption key={index} value={String(index)}>
          {option === null ? t.empty : label}
        </NativeSelectOption>
      ))}
    </NativeSelect>
  );
}

function CheckboxesWidget(props: WidgetProps) {
  const { id, value, onChange, disabled, readonly, options, label } = props;
  const chosen: unknown[] = value ?? [];
  return (
    <div role="group" aria-label={label} className="flex flex-col gap-2">
      {options.enumOptions?.map(({ label: name, value: option }, index) => (
        <Field key={index} orientation="horizontal">
          <Checkbox
            id={index === 0 ? id : `${id}-${index}`}
            checked={chosen.includes(option)}
            disabled={disabled || readonly}
            onCheckedChange={(checked) => onChange(checked ? [...chosen, option] : chosen.filter((other) => other !== option))}
          />
          <FieldLabel htmlFor={index === 0 ? id : `${id}-${index}`} className="font-normal">
            {name}
          </FieldLabel>
        </Field>
      ))}
    </div>
  );
}

function TextareaWidget(props: WidgetProps) {
  const { value, onChange, disabled, readonly, options } = props;
  return (
    <Textarea
      {...describe(props)}
      rows={3}
      value={value ?? ''}
      disabled={disabled || readonly}
      onChange={(event) => onChange(event.target.value === '' ? options.emptyValue : event.target.value)}
    />
  );
}

function DateTimeWidget(props: WidgetProps) {
  const { value, onChange, disabled, readonly } = props;
  return (
    <Input
      {...describe(props)}
      type="datetime-local"
      step="1"
      value={value ? localTimeOf(value) : ''}
      disabled={disabled || readonly}
      onChange={(event) => onChange(event.target.value ? new Date(event.target.value).toISOString() : undefined)}
    />
  );
}

function localTimeOf(value: string): string {
  const time = new Date(value);
  if (Number.isNaN(time.getTime())) return '';
  return new Date(time.getTime() - time.getTimezoneOffset() * 60_000).toISOString().slice(0, 19);
}

function BinaryWidget(props: WidgetProps) {
  const t = useText();
  const { value, onChange, disabled, readonly } = props;
  return (
    <>
      <Input {...describe(props)} type="file" disabled={disabled || readonly} onChange={(event) => onChange(event.target.files?.[0])} />
      {value instanceof File && <FieldDescription>{t.chosenFile(value.name)}</FieldDescription>}
    </>
  );
}

function JsonField({ fieldPathId, formData, onChange, name, schema, required, disabled, readonly, rawErrors = [], registry }: FieldProps) {
  const t = useText();
  const [text, setText] = useState(() => (formData === undefined ? '' : JSON.stringify(formData, null, 2)));
  const [isInvalid, setIsInvalid] = useState(false);
  const id = fieldPathId.$id;
  const { unreadable } = registry.formContext as FormContext;
  useEffect(() => {
    if (!isInvalid) return;
    unreadable.set(id, fieldPathId.path);
    return () => void unreadable.delete(id);
  }, [isInvalid, unreadable, id, fieldPathId.path]);
  const change = (entered: string) => {
    setText(entered);
    const read = readJson(entered);
    setIsInvalid(!read.isValid);
    onChange(read.isValid ? read.value : entered, fieldPathId.path, read.isValid ? undefined : ({ __errors: [t.jsonInvalid] } as ErrorSchema));
  };
  return (
    <Field data-invalid={isInvalid || undefined} className="gap-1 @md/field-group:grid @md/field-group:grid-cols-[10rem_minmax(0,1fr)] @md/field-group:gap-x-4">
      <FieldLabel htmlFor={id} className="@md/field-group:pt-1.5">{schema.title ?? name}</FieldLabel>
      <div className="flex min-w-0 flex-col gap-1">
      <Textarea
        id={id}
        rows={4}
        className="font-mono"
        spellCheck={false}
        value={text}
        disabled={disabled || readonly}
        aria-required={required || undefined}
        aria-invalid={isInvalid || rawErrors.length > 0 || undefined}
        aria-describedby={`${id}__hint`}
        onChange={(event) => change(event.target.value)}
      />
      <div id={`${id}__hint`}>
        {schema.description && <Markdown text={schema.description} className="line-clamp-2 text-xs text-muted-foreground" />}
        <FieldDescription className="text-xs">{t.jsonHint}</FieldDescription>
      </div>
      </div>
    </Field>
  );
}

function readJson(text: string): { isValid: true; value: unknown } | { isValid: false } {
  if (text.trim() === '') return { isValid: true, value: undefined };
  try {
    return { isValid: true, value: JSON.parse(text) };
  } catch {
    return { isValid: false };
  }
}

export const widgets: RegistryWidgetsType = {
  BinaryWidget,
  CheckboxWidget,
  CheckboxesWidget,
  DateTimeWidget,
  SelectWidget,
  TextareaWidget,
};

export const fields: RegistryFieldsType = { JsonField };
