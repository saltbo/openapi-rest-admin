import { cn } from 'cn';
import { SearchIcon } from 'lucide-react';
import { Link, useSearchParams } from 'react-router';
import { identityOf } from '~/shared/lib/identity';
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
    <div className="flex flex-col gap-9">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <InputGroup className="h-11 max-w-md bg-background">
          <InputGroupAddon className="pl-3">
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
      {found.length === 0 && <p className="text-muted-foreground">{t.noServiceFoundHint}</p>}
      {groups.map(({ name, entries }) => {
        const isNamed = Boolean(name) || groups.length > 1;
        return (
          <section key={name} aria-label={name || t.other} className={cn('grid gap-x-6 gap-y-2', isNamed && '@4xl/admin:grid-cols-[9.5rem_minmax(0,1fr)]')}>
            {isNamed && <h2 className="text-base font-semibold @4xl/admin:pt-3">{name || t.other}</h2>}
            <ul className="-mx-3 grid gap-x-2 gap-y-1 @2xl/admin:grid-cols-2 @4xl/admin:mx-0">
              {entries.map((entry) => (
                <li key={entry.id}>
                  <Service entry={entry} />
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

function Service({ entry }: { entry: ServiceEntry }) {
  const t = useText();
  return (
    <Link
      to={pageOfService(entry.id)}
      data-hue={identityOf(entry.id).hue}
      className="group/link flex h-full min-w-0 items-start gap-3.5 rounded-xl p-3 text-foreground outline-none hover:bg-wash focus-visible:ring-3 focus-visible:ring-ring"
    >
      <ServiceMark id={entry.id} name={entry.name} size="md" />
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="text-base font-semibold wrap-anywhere group-hover/link:text-wash-foreground">{entry.name}</span>
        {entry.description && <span>{entry.description}</span>}
        <span className="text-xs wrap-anywhere text-muted-foreground group-hover/link:text-wash-muted">{hostOf(entry)}</span>
        {entry.usesSignIn && <span className="text-xs text-muted-foreground group-hover/link:text-wash-muted">{t.usesSignIn}</span>}
      </span>
    </Link>
  );
}
