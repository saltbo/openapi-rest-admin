import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query';
import { DownloadIcon, ExternalLinkIcon, RefreshCwIcon } from 'lucide-react';
import { useMemo } from 'react';
import { useSearchParams } from 'react-router';
import { ActionButtons, ActionPanels } from '~/features/actions';
import { RequestError } from '~/features/connection';
import { ApiError, prepareRequest, readOptionsOf, type Resource, useApi } from '~/shared/api';
import { saveFile } from '~/shared/lib/files';
import { useText } from '~/shared/lib/language';
import { FileAnswer, TextAnswer } from '~/shared/ui/answer';
import { Button, buttonVariants } from '~/shared/ui/button';
import { Skeleton } from '~/shared/ui/skeleton';
import { Spinner } from '~/shared/ui/spinner';
import { FullValue } from './FieldValue';
import { Filters } from './Filters';
import { Heading } from './Heading';
import { queryOf, readListState, writeListState } from './listState';
import { RelatedResources } from './RelatedResources';

interface ContentPageProps {
  resource: Resource;
  address: string;
}

export function ContentPage({ resource, address }: ContentPageProps) {
  const t = useText();
  const { connection, version } = useApi();
  const [params, setParams] = useSearchParams();
  const { title, operations, content } = resource;
  const options = useMemo(() => readOptionsOf(operations.read!, connection.securitySchemes), [operations, connection]);
  const state = readListState(params);
  const query = queryOf(state, options);
  const place = { resource, address, query };
  return (
    <div className="flex flex-1 flex-col">
      <Heading resource={resource} address={address} title={title} detail={decodeURI(address)}>
        <ActionButtons actions={resource.actions} />
      </Heading>
      <Filters
        name={title}
        label={t.options}
        hint={t.optionsHint}
        options={options}
        state={state}
        onChange={(changed) => setParams(writeListState(params, { ...state, ...changed }, connection.securitySchemes))}
      />
      <section aria-label={title} className="max-w-4xl px-4 pt-3 pb-6 @4xl/admin:px-5">
        {content === 'file' ? <FileContent key={JSON.stringify([query, version])} {...place} /> : <ReadContent {...place} />}
      </section>
      <div className="px-4 pb-6 empty:hidden @4xl/admin:px-5">
        <RelatedResources resource={resource} address={address} />
      </div>
      <ActionPanels resource={resource} actions={resource.actions} page={address} name="" title={title} />
    </div>
  );
}

interface Place extends ContentPageProps {
  query: Record<string, unknown>;
}

function useSend({ resource, address, query }: Place): () => Promise<unknown> {
  const { client } = useApi();
  return async () => {
    const { operation, options } = prepareRequest(resource, 'read', address);
    return (await client.send(operation, { ...options, query })).body;
  };
}

function FileContent(place: Place) {
  const t = useText();
  const send = useSend(place);
  const download = useMutation({
    gcTime: 0,
    mutationFn: send,
    onSuccess: (answer) => {
      if (answer instanceof File) saveFile(answer);
    },
  });
  return (
    <div className="flex flex-col items-start gap-4">
      {!download.data && (
        <>
          <p className="text-muted-foreground">{t.fileHint}</p>
          <Button disabled={download.isPending} onClick={() => download.mutate()}>
            {download.isPending ? <Spinner aria-label={t.loading} data-icon="inline-start" /> : <DownloadIcon data-icon="inline-start" />}
            {t.download}
          </Button>
        </>
      )}
      {download.error && <ContentProblem {...place} error={download.error} onRetry={() => download.mutate()} />}
      {download.isSuccess && <Answer answer={download.data} />}
    </div>
  );
}

function ReadContent(place: Place) {
  const t = useText();
  const { version } = useApi();
  const { resource, address, query } = place;
  const isCheck = resource.content === 'yes-or-no';
  const send = useSend(place);
  const read = useQuery({
    queryKey: ['records', resource.id, address, 'content', query, version],
    placeholderData: keepPreviousData,
    queryFn: async () => ({ body: isCheck ? await isThere(send) : await send() }),
  });
  if (read.error) return <ContentProblem {...place} error={read.error} onRetry={() => void read.refetch()} />;
  if (read.isPending) return <Skeleton role="status" aria-label={t.loading} className="h-24" />;
  return (
    <div className="flex flex-col items-start gap-4">
      {isCheck ? <YesOrNo isYes={read.data.body === true} /> : <Answer answer={read.data.body} isDescribed={resource.content !== 'unknown'} />}
      <Button variant="outline" onClick={() => void read.refetch()}>
        <RefreshCwIcon data-icon="inline-start" className={read.isFetching ? 'motion-safe:animate-spin' : undefined} />
        {t.refresh}
      </Button>
    </div>
  );
}

async function isThere(send: () => Promise<unknown>): Promise<boolean> {
  try {
    await send();
    return true;
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return false;
    throw error;
  }
}

function YesOrNo({ isYes }: { isYes: boolean }) {
  const t = useText();
  return (
    <div>
      <p className="text-2xl font-semibold">{isYes ? t.yes : t.no}</p>
      <p className="text-muted-foreground">{isYes ? t.saysYes : t.saysNo}</p>
    </div>
  );
}

function Answer({ answer, isDescribed = true }: { answer: unknown; isDescribed?: boolean }) {
  const t = useText();
  return (
    <>
      {!isDescribed && <p className="text-muted-foreground">{t.answerNotDescribed}</p>}
      {answer instanceof File ? (
        <FileAnswer file={answer} />
      ) : answer === undefined || answer === null || answer === '' ? (
        <p>{t.answeredNothing}</p>
      ) : typeof answer === 'string' ? (
        <TextAnswer text={answer} />
      ) : (
        <div className="w-full">
          <FullValue value={answer} schema={{}} />
        </div>
      )}
    </>
  );
}

function ContentProblem({ resource, address, query, error, onRetry }: Place & { error: Error; onRetry: () => void }) {
  const t = useText();
  const { client } = useApi();
  const isUnreachable = error instanceof ApiError && ['redirected', 'not-allowed-here', 'unreachable'].includes(error.kind ?? '');
  const { operation, options } = prepareRequest(resource, 'read', address);
  const elsewhere = isUnreachable ? client.addressOf(operation, { ...options, query }, 'absent') : '';
  const canBeOpened = /^https?:/i.test(elsewhere) && new URL(elsewhere).origin !== location.origin;
  return (
    <div className="flex flex-col items-start gap-3">
      <RequestError error={error} onRetry={onRetry} />
      {canBeOpened && (
        <>
          <p className="text-muted-foreground">{t.openAtApiHint}</p>
          <a href={elsewhere} target="_blank" rel="noreferrer noopener" className={buttonVariants({ variant: 'outline' })}>
            {t.openAtApi}
            <ExternalLinkIcon data-icon="inline-end" />
          </a>
        </>
      )}
    </div>
  );
}
