import { SearchIcon } from 'lucide-react';
import { type CSSProperties, type ReactNode, useId } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useText } from '~/shared/lib/language';
import { InputGroup, InputGroupAddon, InputGroupInput } from '~/shared/ui/input-group';
import { ServiceMark } from '~/shared/ui/marks';
import { factNamesOf, groupServices, hostOf, matchesService, pageOfService, type ServiceEntry } from './serviceIndex';

const SEARCH = 'search';
const EDGE = 'px-4 @4xl/admin:px-6';
const ROW = 'grid gap-x-6 @4xl/admin:grid-cols-(--columns)';

const columnsFor = (facts: number) => `minmax(15rem, 1.3fr) ${facts > 0 ? `repeat(${facts}, minmax(0, 0.55fr))` : ''} minmax(0, 1.6fr)`;

export function ServiceList({ services }: { services: ServiceEntry[] }) {
  const t = useText();
  const [params, setParams] = useSearchParams();
  const query = params.get(SEARCH) ?? '';
  const found = services.filter((entry) => matchesService(entry, query));
  const groups = groupServices(found);
  const names = factNamesOf(services);
  const search = (text: string) => setParams(text ? { [SEARCH]: text } : {}, { replace: true });

  return (
    <div style={{ '--columns': columnsFor(names.length) } as CSSProperties} className="flex flex-col pb-4">
      <div className={`flex flex-wrap items-center gap-x-4 gap-y-2 pb-3 ${EDGE}`}>
        <InputGroup className="max-w-xs">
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
        <p role="status" className="text-muted-foreground">
          {found.length > 0 ? t.serviceCount(found.length) : t.noServiceFound(query)}
        </p>
      </div>
      {found.length === 0 ? (
        <p className={`text-muted-foreground ${EDGE}`}>{t.noServiceFoundHint}</p>
      ) : (
        names.length > 0 && (
          <div aria-hidden="true" className={`hidden h-8 items-center border-y bg-muted text-xs font-medium text-muted-foreground @4xl/admin:grid ${ROW} ${EDGE}`}>
            <span>{t.service}</span>
            {names.map((name) => (
              <span key={name}>{name}</span>
            ))}
            <span>{t.purpose}</span>
          </div>
        )
      )}
      {groups.map(({ name, entries }) => (
        <Group key={name} title={name || (groups.length > 1 ? t.other : '')} label={name || t.other}>
          {entries.map((entry) => (
            <Service key={entry.id} entry={entry} names={names} />
          ))}
        </Group>
      ))}
    </div>
  );
}

function Group({ title, label, children }: { title: string; label: string; children: ReactNode }) {
  return (
    <section aria-label={label}>
      {title && <h2 className={`pt-5 pb-1.5 font-semibold ${EDGE}`}>{title}</h2>}
      <ul className="divide-y border-y">{children}</ul>
    </section>
  );
}

function Service({ entry, names }: { entry: ServiceEntry; names: string[] }) {
  const t = useText();
  const id = useId();
  const { name, description, facts, usesSignIn } = entry;
  return (
    <li>
      <Link
        to={pageOfService(entry.id)}
        aria-labelledby={`${id}-name`}
        aria-describedby={`${id}-host ${id}-about`}
        className={`group/service items-center gap-y-1 py-2 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-inset ${ROW} ${EDGE}`}
      >
        <div className="flex min-w-0 items-center gap-3">
          <ServiceMark name={name} isLarge />
          <div className="flex min-w-0 flex-col">
            <span id={`${id}-name`} className="font-semibold wrap-anywhere group-hover/service:text-primary">
              {name}
            </span>
            <span id={`${id}-host`} className="font-mono text-xs wrap-anywhere text-muted-foreground">
              {hostOf(entry)}
            </span>
          </div>
        </div>
        {names.length > 0 && (
          <dl className="flex flex-wrap gap-x-4 gap-y-0.5 pl-11 @4xl/admin:contents">
            {names.map((fact) => {
              const value = facts.find((candidate) => candidate.name === fact)?.value;
              return (
                <div key={fact} className={value ? 'flex min-w-0 gap-1.5' : 'hidden @4xl/admin:block'}>
                  {value && (
                    <>
                      <dt className="text-muted-foreground @4xl/admin:sr-only">{fact}</dt>
                      <dd className="min-w-0 tabular-nums wrap-anywhere">{value}</dd>
                    </>
                  )}
                </div>
              );
            })}
          </dl>
        )}
        <div id={`${id}-about`} className="flex min-w-0 flex-col pl-11 text-muted-foreground @4xl/admin:pl-0">
          {description && <p>{description}</p>}
          {usesSignIn && <p className="text-xs">{t.usesSignIn}</p>}
        </div>
      </Link>
    </li>
  );
}
