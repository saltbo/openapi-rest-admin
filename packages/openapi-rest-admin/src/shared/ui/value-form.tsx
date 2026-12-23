import { type ReactNode, useState } from 'react';
import type { Schema } from '~/shared/api';
import { useText } from '~/shared/lib/language';
import { Button } from './button';
import { useNameOf } from './field-name';
import { FieldGroup } from './field';
import { type FieldText, isFieldEmpty, readFieldText, ValueField, writeFieldText } from './value-field';

export interface AskedValue {
  name: string;
  schema: Schema;
  description?: string;
  required?: boolean;
}

interface ValueFormProps {
  asked: AskedValue[];
  initial?: Record<string, unknown>;
  submit: string;
  onSubmit: (values: Record<string, FieldText>) => void;
  children?: ReactNode;
}

export function ValueForm({ asked, initial = {}, submit, onSubmit, children }: ValueFormProps) {
  const t = useText();
  const nameOf = useNameOf();
  const [texts, setTexts] = useState<FieldText[]>(() => asked.map(({ name, schema }) => writeFieldText(schema, initial[name] ?? (schema.enum?.length === 1 ? schema.enum[0] : undefined))));
  const [problems, setProblems] = useState<(string | undefined)[]>([]);

  const submitForm = () => {
    const found = asked.map(({ name, schema, required }, index) => problemOf(schema, texts[index], required ? t.fillIn(nameOf(name)) : undefined, t.jsonInvalid));
    setProblems(found);
    if (found.some(Boolean)) return;
    onSubmit(Object.fromEntries(asked.flatMap(({ name }, index) => (isFieldEmpty(texts[index]) ? [] : [[name, texts[index]]]))));
  };

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        event.stopPropagation();
        submitForm();
      }}
    >
      <FieldGroup>
        {asked.map((field, index) => (
          <ValueField
            key={field.name}
            {...field}
            value={texts[index]}
            problem={problems[index]}
            onChange={(value) => setTexts(texts.with(index, value))}
          />
        ))}
        <div className="flex flex-wrap gap-2">
          <Button type="submit">{submit}</Button>
          {children}
        </div>
      </FieldGroup>
    </form>
  );
}

function problemOf(schema: Schema, text: FieldText, whenEmpty: string | undefined, whenInvalid: string): string | undefined {
  if (isFieldEmpty(text)) return whenEmpty;
  try {
    readFieldText(schema, text);
    return undefined;
  } catch {
    return whenInvalid;
  }
}
