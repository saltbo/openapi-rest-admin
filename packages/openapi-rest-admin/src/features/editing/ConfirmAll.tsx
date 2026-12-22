import { useQuery } from '@tanstack/react-query';
import { type ReactNode, useId, useState } from 'react';
import { hasList, prepareRequest, type Resource, type ResourceAction, useApi } from '~/shared/api';
import { useText } from '~/shared/lib/language';
import { Confirm } from '~/shared/ui/confirm';
import { Field, FieldLabel } from '~/shared/ui/field';
import { Input } from '~/shared/ui/input';
import { nameInAddress } from './nameInAddress';
import { RequestLine } from './RequestLine';
import type { Change } from './useChange';

interface ConfirmAllProps {
  resource?: Resource;
  action: ResourceAction;
  page: string;
  record?: Record<string, unknown>;
  change?: Change;
  name: string;
  isWorking: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  children?: ReactNode;
}

const COUNTED = 10;

export function ConfirmAll({ resource, action, page, record, change, name, isWorking, onConfirm, onCancel, children }: ConfirmAllProps) {
  const t = useText();
  const id = useId();
  const [typed, setTyped] = useState('');
  const what = resource ? (action.onRecord ? name : nameInAddress(resource, page)) : action.title;
  const list = resource?.kind === 'records' && !action.onRecord ? resource : undefined;
  return (
    <Confirm
      isOpen
      title={t.runQuestion(action.title, name)}
      description={
        <div className="flex flex-col gap-2 text-left">
          {list ? <Reach list={list} page={page} replaces={action.operation.method === 'PUT'} /> : <p>{t.reachesAllIn(what)}</p>}
          <p>{t.cannotBeUndone}</p>
          <RequestLine resource={resource} page={page} record={record} use={action} change={change} />
        </div>
      }
      confirm={t.run}
      isDestructive
      isReady={typed.trim() === what}
      isWorking={isWorking}
      onConfirm={onConfirm}
      onCancel={onCancel}
    >
      <Field>
        <FieldLabel htmlFor={id} className="block font-normal wrap-anywhere">
          {t.typeToConfirm} <strong className="font-mono font-semibold select-all">{what}</strong>
        </FieldLabel>
        <Input id={id} autoComplete="off" autoCapitalize="off" spellCheck={false} value={typed} onChange={(event) => setTyped(event.target.value)} />
      </Field>
      {children}
    </Confirm>
  );
}

function Reach({ list, page, replaces }: { list: Resource; page: string; replaces: boolean }) {
  const t = useText();
  const { client, version } = useApi();
  const count = useQuery({
    queryKey: ['records', list.id, page, 'count', version],
    enabled: hasList(list),
    gcTime: 0,
    queryFn: async () => {
      if (!hasList(list)) throw new Error('Only a list has a count');
      const { records, total, next, deadEnd } = await client.list(list, { ...prepareRequest(list, 'list', page).options, pageSize: COUNTED });
      return { records: total ?? records.length, isExact: total !== undefined || (!next && !deadEnd) };
    },
  });
  return (
    <>
      <p>{replaces ? t.replacesAllOf(list.title) : t.deletesAllOf(list.title)}</p>
      <p className="font-mono text-xs wrap-anywhere">{decodeURI(page)}</p>
      <p role="status">
        {count.isLoading ? t.counting : !count.data ? t.countUnknown : count.data.isExact ? t.countKnown(count.data.records) : t.countAtLeast(count.data.records)}
      </p>
      <p>{t.filtersDoNotNarrow}</p>
    </>
  );
}
