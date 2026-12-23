import { ArrowRightIcon, SearchIcon } from 'lucide-react';
import { Link, useSearchParams } from 'react-router';
import { useText } from '~/shared/lib/language';
import { InputGroup, InputGroupAddon, InputGroupInput } from '~/shared/ui/input-group';
import { ServiceMark } from '~/shared/ui/marks';
import { groupServices, hostOf, matchesService, pageOfService, type ServiceEntry } from './serviceIndex';

const SEARCH = 'search';

export function ServiceList({ services }: { services: ServiceEntry[] }) {
  const t = useText();
  const [params, setParams] = useSearchParams();
  const query = params.get(SEARCH) ?? '';
  const found = services.filter((entry) => matchesService(entry, query));
  const groups = groupServices(found);
  const search = (text: string) => setParams(text ? { [SEARCH]: text } : {}, { replace: true });

  return (
    <div className="flex flex-col">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b px-4 py-2">
        <InputGroup className="max-w-sm">
          <InputGroupAddon>
            <SearchIcon />
          </InputGroupAddon>
          <InputGroupInput
            type="search"
            aria-label={t.searchServices}
            placeholder={t.searchServices}
            value={query}
            onChange={(event) => search(event.target.value)}
          />
        </InputGroup>
        <p role="status" className="text-muted-foreground tabular-nums">
          {found.length > 0 ? t.serviceCount(found.length) : t.noServiceFound(query)}
        </p>
      </div>
      {found.length === 0 && <p className="p-4 text-muted-foreground">{t.noServiceFoundHint}</p>}
      <div className="@5xl/main:grid @5xl/main:grid-cols-[fit-content(17rem)_auto_auto_auto_auto_minmax(16rem,1fr)_auto]">
        {groups.map(({ name, entries }) => (
          <section key={name} aria-label={name || t.other} className="col-span-full @5xl/main:grid @5xl/main:grid-cols-subgrid">
            {(name || groups.length > 1) && <h2 className="col-span-full border-b bg-muted px-4 py-1.5 text-xs font-semibold text-muted-foreground">{name || t.other}</h2>}
            <ul className="col-span-full @5xl/main:grid @5xl/main:grid-cols-subgrid">
              {entries.map((entry) => (
                <Service key={entry.id} entry={entry} />
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}

function Service({ entry }: { entry: ServiceEntry }) {
  const t = useText();
  const facts = [...(entry.description?.split('\n').filter(Boolean) ?? []), ...(entry.usesSignIn ? [t.usesSignIn] : [])];
  return (
    <li className="col-span-full border-b @5xl/main:grid @5xl/main:grid-cols-subgrid">
      <Link
        to={pageOfService(entry.id)}
        className="group/link col-span-full flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5 outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset @5xl/main:grid @5xl/main:grid-cols-subgrid @5xl/main:gap-x-6 @5xl/main:py-2"
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <ServiceMark name={entry.name} className="size-8 text-sm" />
          <span className="flex min-w-0 flex-col">
            <span className="text-base leading-5 font-semibold wrap-anywhere">{entry.name}</span>{' '}
            <span className="max-w-64 truncate font-mono text-xs text-muted-foreground">{hostOf(entry)}</span>
          </span>
        </span>{' '}
        <Facts facts={facts} />
        <ArrowRightIcon aria-hidden="true" className="hidden size-4 text-muted-foreground group-hover/link:text-foreground @5xl/main:block" />
      </Link>
    </li>
  );
}

const MOST_CELLS = 5;

function Facts({ facts }: { facts: string[] }) {
  if (facts.length === 1) return <span className="basis-full text-muted-foreground @5xl/main:col-span-5">{facts[0]}</span>;
  const cells = facts.length > MOST_CELLS ? [...facts.slice(0, MOST_CELLS - 1), facts.slice(MOST_CELLS - 1).join(' ')] : facts;
  return (
    <span className="flex basis-full flex-wrap gap-x-4 gap-y-0.5 text-muted-foreground @5xl/main:col-span-5 @5xl/main:grid @5xl/main:grid-cols-subgrid @5xl/main:items-center @5xl/main:gap-x-6">
      {cells.map((fact) => (
        <span key={fact} className="tabular-nums @5xl/main:max-w-46 @5xl/main:last:max-w-none">
          {fact}{' '}
        </span>
      ))}
    </span>
  );
}
