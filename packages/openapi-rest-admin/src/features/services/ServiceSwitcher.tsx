import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { useText } from '~/shared/lib/language';
import { Button } from '~/shared/ui/button';
import {
  Combobox,
  ComboboxCollection,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxGroup,
  ComboboxInput,
  ComboboxItem,
  ComboboxLabel,
  ComboboxList,
  ComboboxTrigger,
} from '~/shared/ui/combobox';
import { ServiceMark } from '~/shared/ui/marks';
import { groupServices, hostOf, matchesService, pageOfService, type ServiceEntry } from './serviceIndex';

export function ServiceSwitcher({ services, current }: { services: ServiceEntry[]; current: ServiceEntry }) {
  const t = useText();
  const navigate = useNavigate();
  const { state } = useLocation();
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const { activeElement } = trigger.current!.getRootNode() as Document | ShadowRoot;
    if (state?.isSwitched && (!activeElement || activeElement === document.body)) trigger.current!.focus();
  }, []);

  const groups = groupServices(services).map(({ name, entries }) => ({ value: name, items: entries }));
  return (
    <Combobox
      items={groups}
      value={current}
      isItemEqualToValue={(a: ServiceEntry, b: ServiceEntry) => a.id === b.id}
      itemToStringLabel={({ name }: ServiceEntry) => name}
      filter={(entry: ServiceEntry, query) => matchesService(entry, query.trim())}
      onValueChange={(chosen: ServiceEntry | null) => {
        if (chosen && chosen.id !== current.id) void navigate(pageOfService(chosen.id), { state: { isSwitched: true } });
      }}
    >
      <ComboboxTrigger
        ref={trigger}
        render={<Button variant="ghost" className="min-w-0 flex-1 shrink justify-start gap-2 px-1.5 text-base font-semibold [&>svg]:ml-auto" />}
        aria-label={t.switchService(current.name)}
      >
        <ServiceMark name={current.name} />
        <span className="truncate">{current.name}</span>
      </ComboboxTrigger>
      <ComboboxContent className="w-80 *:data-[slot=input-group]:border-input *:data-[slot=input-group]:bg-transparent">
        <ComboboxInput showTrigger={false} placeholder={t.searchServices} aria-label={t.searchServices} />
        <ComboboxEmpty>
          {t.noServiceMatches} {t.noServiceFoundHint}
        </ComboboxEmpty>
        <ComboboxList>
          {(group: (typeof groups)[number]) => (
            <ComboboxGroup key={group.value} items={group.items}>
              {(group.value || groups.length > 1) && <ComboboxLabel>{group.value || t.other}</ComboboxLabel>}
              <ComboboxCollection>
                {(entry: ServiceEntry) => (
                  <ComboboxItem key={entry.id} value={entry}>
                    <ServiceMark name={entry.name} />
                    <span className="flex min-w-0 flex-col">
                      <span className="wrap-anywhere">{entry.name}</span>
                      <span className="font-mono text-xs wrap-anywhere text-muted-foreground">{hostOf(entry)}</span>
                    </span>
                  </ComboboxItem>
                )}
              </ComboboxCollection>
            </ComboboxGroup>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}
