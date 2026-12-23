import { type FormEvent, useId, useState } from 'react';
import { type Credential, type SecurityScheme, useApi } from '~/shared/api';
import { useText } from '~/shared/lib/language';
import { Badge } from '~/shared/ui/badge';
import { Button } from '~/shared/ui/button';
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '~/shared/ui/field';
import { Input } from '~/shared/ui/input';
import { Markdown } from '~/shared/ui/markdown';
import { NativeSelect, NativeSelectOption } from '~/shared/ui/native-select';
import { type AskedValue, ValueForm } from '~/shared/ui/value-form';

export function ConnectionSettings() {
  const t = useText();
  const { connection } = useApi();
  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col gap-4">
        {connection.asksForCredentials && <h3 className="text-base font-semibold">{t.server}</h3>}
        <ServerForm />
      </section>
      {connection.asksForCredentials && <Credentials />}
    </div>
  );
}

function Credentials() {
  const t = useText();
  const { connection } = useApi();
  const { origins } = connection;
  const [chosenOrigin, setChosenOrigin] = useState<string>();
  const sendToId = useId();
  const origin = chosenOrigin && origins.includes(chosenOrigin) ? chosenOrigin : origins[0];
  const schemes = Object.entries(connection.securitySchemes);

  return (
    <section className="flex flex-col gap-4">
      <h3 className="text-base font-semibold">{t.credentials}</h3>
      {schemes.length === 0 && <p className="text-muted-foreground">{t.noSchemes}</p>}
      {schemes.length > 0 && !origin && <p className="text-muted-foreground">{t.chooseServerFirst}</p>}
      {schemes.length > 0 && origin && (
        <>
          <p className="text-muted-foreground wrap-anywhere">{t.credentialsStay(origin)}</p>
          {origins.length > 1 && (
            <Field>
              <FieldLabel htmlFor={sendToId}>{t.sendCredentialsTo}</FieldLabel>
              <NativeSelect id={sendToId} className="w-full" value={origin} onChange={(event) => setChosenOrigin(event.target.value)}>
                {origins.map((value) => (
                  <NativeSelectOption key={value}>{value}</NativeSelectOption>
                ))}
              </NativeSelect>
            </Field>
          )}
          {schemes.map(([name, scheme]) => (
            <CredentialEntry key={`${origin} ${name}`} origin={origin} name={name} scheme={scheme} />
          ))}
        </>
      )}
    </section>
  );
}

function ServerForm() {
  const t = useText();
  const id = useId();
  const { connection } = useApi();
  const { servers, selected } = connection;
  const [url, setUrl] = useState(selected.url);
  const [problem, setProblem] = useState<string>();
  const server = servers.find((candidate) => candidate.url === url)!;
  const asked: AskedValue[] = Object.entries(server.variables).map(([name, variable]) => ({
    name,
    description: [variable.description, variable.default && `${name} = ${variable.default}`].filter(Boolean).join(' '),
    required: variable.default === undefined,
    schema: { type: 'string', ...(variable.enum && { enum: variable.enum }) },
  }));

  return (
    <>
      <Field>
        <FieldLabel htmlFor={id}>{t.address}</FieldLabel>
        <NativeSelect id={id} className="w-full" value={url} onChange={(event) => setUrl(event.target.value)}>
          {servers.map((candidate) => (
            <NativeSelectOption key={candidate.url} value={candidate.url}>
              {candidate.description ? `${candidate.url} (${candidate.description})` : candidate.url}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </Field>
      {(asked.length > 0 || servers.length > 1) && (
        <ValueForm
          key={url}
          asked={asked}
          initial={url === selected.url ? selected.variables : {}}
          submit={t.useServer}
          onSubmit={(values) => {
            try {
              connection.selectServer({ url, variables: values as Record<string, string> });
              setProblem(undefined);
            } catch (error) {
              setProblem((error as Error).message);
            }
          }}
        />
      )}
      {problem && <FieldError>{problem}</FieldError>}
    </>
  );
}

interface CredentialEntryProps {
  origin: string;
  name: string;
  scheme: SecurityScheme;
}

function CredentialEntry({ origin, name, scheme }: CredentialEntryProps) {
  const t = useText();
  const id = useId();
  const { connection } = useApi();
  const [problem, setProblem] = useState<string>();
  const isEntered = connection.hasCredential(origin, name);
  const takesSession = scheme.type === 'oauth' || scheme.type === 'bearer';

  if (scheme.type === 'unsupported') return <p className="text-muted-foreground">{t.schemeUnsupported(name, scheme.declared)}</p>;
  if (scheme.type === 'apiKey' && scheme.in === 'cookie') {
    return <p className="text-muted-foreground">{t.schemeByCookie(name, scheme.parameter)}</p>;
  }

  const isBasic = scheme.type === 'basic';
  const label = isBasic ? t.username : scheme.type === 'apiKey' ? scheme.parameter : t.accessToken;
  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const given = new FormData(event.currentTarget);
    const value = String(given.get('value')).trim();
    setProblem(value ? undefined : t.fillIn(label));
    if (!value) return;
    const credential: Credential = isBasic ? { username: value, password: String(given.get('password')) } : { value };
    event.currentTarget.reset();
    connection.enterCredential(origin, name, credential);
  };

  return (
    <form aria-label={name} noValidate onSubmit={save} className="rounded-xl bg-ground p-4 [--background:var(--popover)]">
      <FieldGroup>
        <div className="flex items-center gap-2">
          <h4 className="font-medium wrap-anywhere">{name}</h4>
          {isEntered && <Badge>{t.entered}</Badge>}
          {!isEntered && takesSession && connection.hasSession(origin) && <Badge>{t.signedIn}</Badge>}
        </div>
        <Field data-invalid={problem ? true : undefined}>
          <FieldLabel htmlFor={`${id}-value`}>{label}</FieldLabel>
          <Input
            id={`${id}-value`}
            name="value"
            type={isBasic ? 'text' : 'password'}
            autoComplete={isBasic ? 'off' : 'new-password'}
            aria-invalid={problem ? true : undefined}
            aria-describedby={problem ? `${id}-problem` : undefined}
          />
          {problem && <FieldError id={`${id}-problem`}>{problem}</FieldError>}
          {scheme.description && !isBasic && <Markdown text={scheme.description} className="line-clamp-3 text-muted-foreground" />}
        </Field>
        {isBasic && (
          <Field>
            <FieldLabel htmlFor={`${id}-password`}>{t.password}</FieldLabel>
            <Input id={`${id}-password`} name="password" type="password" autoComplete="new-password" />
          </Field>
        )}
        <div className="flex gap-2">
          <Button type="submit">{t.saveCredential}</Button>
          {isEntered && (
            <Button type="button" variant="outline" onClick={() => connection.forgetCredential(origin, name)}>
              {t.forgetCredential}
            </Button>
          )}
        </div>
      </FieldGroup>
    </form>
  );
}
