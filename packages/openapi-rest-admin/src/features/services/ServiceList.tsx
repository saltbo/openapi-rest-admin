import { SearchIcon } from 'lucide-react';
import { Link, useSearchParams } from 'react-router';
import { useText } from '~/shared/lib/language';
import { InputGroup, InputGroupAddon, InputGroupInput } from '~/shared/ui/input-group';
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
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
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
        <p role="status" className="text-muted-foreground">
          {found.length > 0 ? t.serviceCount(found.length) : t.noServiceFound(query)}
        </p>
      </div>
      {found.length === 0 && <p className="text-muted-foreground">{t.noServiceFoundHint}</p>}
      {groups.map(({ name, entries }) => (
        <section key={name} aria-label={name || t.other} className="flex flex-col gap-2">
          {(name || groups.length > 1) && <h2 className="font-medium text-muted-foreground">{name || t.other}</h2>}
          <ul className="grid gap-x-8 @3xl/admin:grid-cols-2">
            {entries.map((entry) => (
              <li key={entry.id} className="border-b">
                <Link
                  to={pageOfService(entry.id)}
                  className="group/link flex min-w-0 flex-col gap-0.5 rounded-md py-2.5 outline-none focus-visible:ring-3 focus-visible:ring-ring"
                >
                  <span className="font-medium wrap-anywhere group-hover/link:text-primary">{entry.name}</span>
                  <span className="font-mono text-xs wrap-anywhere text-muted-foreground">{hostOf(entry)}</span>
                  {entry.description && <span className="text-muted-foreground">{entry.description}</span>}
                  {entry.usesSignIn && <span className="text-xs text-muted-foreground">{t.usesSignIn}</span>}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
