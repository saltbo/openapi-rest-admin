import { cn } from 'cn';
import type { Adapter, Api } from 'openapi-rest-admin';
import { type FormEvent, useId, useState } from 'react';
import { useText } from '~/shared/lib/language';
import { Button, buttonVariants } from '~/shared/ui/button';
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet } from '~/shared/ui/field';
import { Input } from '~/shared/ui/input';
import { Textarea } from '~/shared/ui/textarea';
import { openDocument } from './openDocument';
import { readAdapter, readDocumentAddress, readServer, type Trial, type TrialDocument, TrialProblem } from './trial';

interface Opened {
  document: TrialDocument;
  adapter?: Adapter;
  api: Api;
}

export function TrialForm({ onOpen }: { onOpen: (trial: Trial) => void }) {
  const [opened, setOpened] = useState<Opened>();
  const [address, setAddress] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [adapterText, setAdapterText] = useState('');
  if (opened) return <RecordsStep opened={opened} onBack={() => {
    setOpened(undefined);
    setFile(null);
  }} onOpen={onOpen} />;
  return <DocumentStep address={address} setAddress={setAddress} file={file} setFile={setFile} adapterText={adapterText} setAdapterText={setAdapterText} onRead={setOpened} />;
}

interface DocumentStepProps {
  address: string;
  setAddress: (address: string) => void;
  file: File | null;
  setFile: (file: File | null) => void;
  adapterText: string;
  setAdapterText: (text: string) => void;
  onRead: (opened: Opened) => void;
}

function DocumentStep({ address, setAddress, file, setFile, adapterText, setAdapterText, onRead }: DocumentStepProps) {
  const t = useText();
  const id = useId();
  const [error, setError] = useState<Error>();
  const [isReading, setIsReading] = useState(false);
  const problemAt = (field: string) => (error && fieldOf(error) === field ? explain(error, t.problems) : undefined);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(undefined);
    setIsReading(true);
    try {
      if (!file && address.trim() === '') throw new TrialProblem('document', (problems) => problems.documentMissing);
      const document = file ? { text: await file.text() } : { url: readDocumentAddress(address) };
      const adapter = readAdapter(adapterText);
      onRead({ document, adapter, api: await openDocument(document, adapter) });
    } catch (caught) {
      setError(caught as Error);
    } finally {
      setIsReading(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate>
      <FieldGroup>
        <Field data-invalid={problemAt('document') ? true : undefined}>
          <FieldLabel htmlFor={`${id}-address`}>{t.documentAddress}</FieldLabel>
          <Input
            id={`${id}-address`}
            type="url"
            placeholder="https://api.example.com/openapi.json"
            value={address}
            disabled={file !== null}
            aria-invalid={problemAt('document') ? true : undefined}
            aria-describedby={`${id}-document-hint`}
            onChange={(event) => setAddress(event.target.value)}
          />
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-muted-foreground">{t.or}</span>
            <input
              key={file ? 'chosen' : 'none'}
              id={`${id}-file`}
              type="file"
              accept=".json,.yaml,.yml,application/json,application/yaml"
              className="peer sr-only"
              onChange={(event) => setFile(event.target.files?.[0] ?? null)}
            />
            <label htmlFor={`${id}-file`} className={cn(buttonVariants({ variant: 'outline' }), 'cursor-pointer peer-focus-visible:ring-3 peer-focus-visible:ring-ring/50')}>
              {t.chooseFile}
            </label>
            {file && (
              <>
                <span className="wrap-anywhere">{file.name}</span>
                <Button type="button" variant="ghost" onClick={() => setFile(null)}>
                  {t.removeFile}
                </Button>
              </>
            )}
          </div>
          <div id={`${id}-document-hint`} className="flex flex-col gap-1">
            <FieldDescription>{t.documentHint}</FieldDescription>
            {problemAt('document') && <FieldError>{problemAt('document')}</FieldError>}
          </div>
        </Field>
        <Field data-invalid={problemAt('adapter') ? true : undefined}>
          <FieldLabel htmlFor={`${id}-adapter`}>{t.adapterField}</FieldLabel>
          <Textarea
            id={`${id}-adapter`}
            rows={5}
            className="max-h-80 font-mono text-xs"
            spellCheck={false}
            placeholder={'{ "version": 1, "defaults": { "postToRecord": "update" } }'}
            value={adapterText}
            aria-invalid={problemAt('adapter') ? true : undefined}
            aria-describedby={`${id}-adapter-hint`}
            onChange={(event) => setAdapterText(event.target.value)}
          />
          <div id={`${id}-adapter-hint`} className="flex flex-col gap-1">
            <FieldDescription>
              {t.adapterHint}{' '}
              <a href="https://github.com/saltbo/openapi-rest-admin/blob/master/docs/ADAPTERS.md" target="_blank" rel="noopener noreferrer">
                {t.aboutAdapters}
              </a>
            </FieldDescription>
            {problemAt('adapter') && <FieldError className="whitespace-pre-line wrap-anywhere">{problemAt('adapter')}</FieldError>}
          </div>
        </Field>
        <div className="flex items-center gap-3">
          <Button type="submit" disabled={isReading}>
            {t.readDocument}
          </Button>
          <span role="status" className="text-muted-foreground">
            {isReading && t.reading}
          </span>
        </div>
      </FieldGroup>
    </form>
  );
}

function RecordsStep({ opened, onBack, onOpen }: { opened: Opened; onBack: () => void; onOpen: (trial: Trial) => void }) {
  const t = useText();
  const id = useId();
  const { document, adapter, api } = opened;
  const addresses = api.serverChoices.map(({ url }) => url).filter((url) => /^https?:\/\/[^{}]+$/i.test(url));
  const [isSimulated, setIsSimulated] = useState(true);
  const documented = 'url' in document || !addresses[0]?.startsWith(location.origin) ? addresses[0] : undefined;
  const [server, setServer] = useState(documented ?? '');
  const [error, setError] = useState<Error>();
  const covered = api.operations.length - api.unassigned.length;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    try {
      onOpen({ title: api.title, document, adapter, server: isSimulated ? documented && readServer(documented) : readServer(server), isSimulated });
    } catch (caught) {
      setError(caught as Error);
    }
  };

  return (
    <form onSubmit={submit} noValidate>
      <FieldGroup>
        <div className="border-l-2 border-primary pl-3">
          <p className="font-medium wrap-anywhere">{api.title}</p>
          <p className="text-muted-foreground">{api.resources.length > 0 ? t.found(api.resources.length, covered, api.operations.length) : t.nothingFound}</p>
        </div>
        <FieldSet>
          <FieldLegend variant="label">{t.records}</FieldLegend>
          {[true, false].map((choice) => (
            <label key={String(choice)} className="flex items-start gap-2">
              <input type="radio" name="records" className="mt-0.5 size-4" checked={isSimulated === choice} onChange={() => setIsSimulated(choice)} />
              {choice ? t.simulatedChoice : t.realChoice}
            </label>
          ))}
        </FieldSet>
        {!isSimulated && (
          <Field data-invalid={error ? true : undefined}>
            <FieldLabel htmlFor={`${id}-server`}>{t.server}</FieldLabel>
            <Input
              id={`${id}-server`}
              type="url"
              list={`${id}-servers`}
              value={server}
              aria-invalid={error ? true : undefined}
              aria-describedby={`${id}-server-hint`}
              onChange={(event) => setServer(event.target.value)}
            />
            <datalist id={`${id}-servers`}>
              {addresses.map((choice) => (
                <option key={choice} value={choice} />
              ))}
            </datalist>
            <div id={`${id}-server-hint`} className="flex flex-col gap-1">
              <FieldDescription>{t.serverHint}</FieldDescription>
              {error && <FieldError>{explain(error, t.problems)}</FieldError>}
            </div>
          </Field>
        )}
        <div className="flex flex-wrap gap-2">
          <Button type="submit">{t.openAdmin}</Button>
          <Button type="button" variant="outline" onClick={onBack}>
            {t.startOver}
          </Button>
        </div>
      </FieldGroup>
    </form>
  );
}

const fieldOf = (error: Error) => {
  if (error instanceof TrialProblem) return error.field;
  return error.name === 'AdapterError' ? 'adapter' : 'document';
};

function explain(error: Error, problems: Parameters<TrialProblem['explain']>[0]): string {
  if (error instanceof TrialProblem) return error.explain(problems);
  return fieldOf(error) === 'adapter' ? problems.adapterMisfit(error.message) : problems.notADocument(error.message);
}
