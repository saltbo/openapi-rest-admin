import { type FormEvent, useId, useState } from 'react';
import { useText } from '~/shared/lib/language';
import { Button } from '~/shared/ui/button';
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '~/shared/ui/field';
import { Input } from '~/shared/ui/input';
import { explain } from './explain';
import type { OpenedDocument } from './openDocument';
import { readServer, type Trial } from './trial';

interface ServerFieldProps {
  value: string;
  onChange: (value: string) => void;
  suggested?: string[];
  hint: string;
  problem?: string;
}

export function ServerField({ value, onChange, suggested = [], hint, problem }: ServerFieldProps) {
  const t = useText();
  const id = useId();
  return (
    <Field data-invalid={problem ? true : undefined}>
      <FieldLabel htmlFor={id}>{t.server}</FieldLabel>
      <Input
        id={id}
        type="url"
        list={`${id}-suggested`}
        value={value}
        aria-invalid={problem ? true : undefined}
        aria-describedby={`${id}-hint`}
        onChange={(event) => onChange(event.target.value)}
      />
      <datalist id={`${id}-suggested`}>
        {suggested.map((choice) => (
          <option key={choice} value={choice} />
        ))}
      </datalist>
      <div id={`${id}-hint`} className="flex flex-col gap-1">
        <FieldDescription className="wrap-anywhere">{hint}</FieldDescription>
        {problem && <FieldError>{problem}</FieldError>}
      </div>
    </Field>
  );
}

export function ServerForm({ opened, hint, onOpen }: { opened: OpenedDocument; hint: string; onOpen: (trial: Trial) => void }) {
  const t = useText();
  const [server, setServer] = useState('');
  const [error, setError] = useState<Error>();
  const { document, adapter, api } = opened;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    try {
      onOpen({ title: api.title, document, adapter, server: readServer(server), isSimulated: false });
    } catch (caught) {
      setError(caught as Error);
    }
  };
  return (
    <form onSubmit={submit} noValidate>
      <FieldGroup>
        <ServerField value={server} onChange={setServer} hint={`${hint} ${t.serverHint}`} problem={error && explain(error, t.problems)} />
        <Button type="submit" className="self-start">
          {t.openAdmin}
        </Button>
      </FieldGroup>
    </form>
  );
}
