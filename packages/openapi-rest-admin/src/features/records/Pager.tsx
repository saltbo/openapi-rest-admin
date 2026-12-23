import { useId } from 'react';
import type { ResourcePage } from '~/shared/api';
import { useText } from '~/shared/lib/language';
import { Button } from '~/shared/ui/button';
import { Input } from '~/shared/ui/input';
import { NativeSelect, NativeSelectOption } from '~/shared/ui/native-select';
import { isFirstPage, type ListState, USUAL_PAGE_SIZE } from './listState';

interface PagerProps {
  shown: ResourcePage;
  state: ListState;
  sizes: number[];
  canGoBack: boolean;
  onPrevious: () => void;
  onChange: (changed: Partial<ListState>) => void;
  onNext: () => void;
}

export function Pager({ shown, state, sizes, canGoBack, onPrevious, onNext, onChange }: PagerProps) {
  const t = useText();
  const sizeId = useId();
  const { position } = state;
  const page = 'page' in position ? position.page : undefined;
  const { records, total, pageSize, isNumbered, next, deadEnd } = shown;
  const isAlone = isFirstPage(position) && !next;
  const from = page === undefined ? 0 : (page - 1) * pageSize + 1;
  const pageCount = total === undefined ? 0 : Math.ceil(total / pageSize);

  return (
    <nav aria-label={t.paging} className="flex shrink-0 flex-wrap items-center justify-between gap-x-6 gap-y-1.5 border-t bg-muted px-4 py-1.5">
      <p className="text-muted-foreground tabular-nums">
        {isNumbered && total !== undefined && records.length > 0
          ? t.range(from, from + records.length - 1, total)
          : total !== undefined
            ? t.items(total)
            : isAlone && !deadEnd
              ? t.items(records.length)
              : page !== undefined && t.pageNumber(page)}
      </p>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
        {sizes.length > 1 && (!isAlone || records.length >= USUAL_PAGE_SIZE) && (
          <div className="flex items-center gap-2">
            <label htmlFor={sizeId} className="sr-only text-muted-foreground @2xl/main:not-sr-only">
              {t.recordsPerPage}
            </label>
            <NativeSelect size="sm" id={sizeId} value={Math.max(state.pageSize, sizes[0])} onChange={(event) => onChange({ pageSize: Number(event.target.value) })}>
              {sizes.map((size) => (
                <NativeSelectOption key={size}>{size}</NativeSelectOption>
              ))}
            </NativeSelect>
          </div>
        )}
        {isNumbered && pageCount > 2 && (
          <form
            className="flex items-center gap-2 text-muted-foreground tabular-nums"
            onSubmit={(event) => {
              event.preventDefault();
              const wanted = Number(new FormData(event.currentTarget).get('page'));
              onChange({ position: { page: Math.min(Math.max(1, Math.trunc(wanted) || 1), pageCount) } });
            }}
          >
            <Input key={page} name="page" type="number" min={1} max={pageCount} defaultValue={page} aria-label={t.goToPage} className="h-7 w-14 bg-background text-foreground" />
            {t.ofPages(pageCount)}
          </form>
        )}
        {!isAlone && (
          <div className="flex gap-1.5">
            <Button variant="outline" size="sm" disabled={isFirstPage(position)} onClick={onPrevious}>
              {canGoBack ? t.previousPage : t.firstPage}
            </Button>
            <Button variant="outline" size="sm" disabled={!next} onClick={onNext}>
              {t.nextPage}
            </Button>
          </div>
        )}
      </div>
      {deadEnd && <p className="max-w-prose basis-full text-muted-foreground">{t.deadEnds[deadEnd]}</p>}
    </nav>
  );
}
