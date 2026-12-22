import { ChevronRightIcon } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { type ActionGroup, hasList, recordParametersOf, type Resource, type UnassignedOperation, type UnassignedReason, useApi } from '~/shared/api';
import { useText } from '~/shared/lib/language';
import { Button } from '~/shared/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '~/shared/ui/collapsible';
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '~/shared/ui/empty';
import { groupByTag, type IndexedResource, indexResources, isNamedByItsEntry } from './resourceIndex';

const MOST_LISTED = 50;

export function ResourceOverview() {
  const t = useText();
  const { parser } = useApi();
  const groups = useMemo(() => groupByTag(indexResources(parser.getResources()), parser.getActionGroups()), [parser]);
  const alone = groups.filter(isNamedByItsEntry);
  const unassigned = parser.getUnassignedOperations();
  return (
    <div className="flex flex-col gap-10">
      {groups.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyTitle>{t.noResources}</EmptyTitle>
            <EmptyDescription>{t.noResourcesHint}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="flex flex-col gap-8">
          {alone.length > 0 && <Entries entries={alone.flatMap((group) => group.entries)} />}
          {groups.filter((group) => !alone.includes(group)).map(({ tag, entries, details, actions }) => (
            <section key={tag} aria-label={tag || t.other} className="flex flex-col gap-2">
              {(tag || groups.length > 1) && <h2 className="font-medium text-muted-foreground">{tag || t.other}</h2>}
              {entries.length > 0 && <Entries entries={entries} />}
              {details.length > 0 && <Details entries={details} />}
              {actions && <ActionsLink group={actions} />}
            </section>
          ))}
        </div>
      )}
      {unassigned.length > 0 && <LeftOut operations={unassigned} />}
    </div>
  );
}

function Details({ entries }: { entries: IndexedResource[] }) {
  const t = useText();
  return (
    <Collapsible>
      <CollapsibleTrigger render={<Button variant="ghost" className="group/trigger -ml-2.5 text-muted-foreground" />}>
        <ChevronRightIcon data-icon="inline-start" className="transition-transform group-aria-expanded/trigger:rotate-90" />
        {t.settingsAndDetails} ({entries.length})
      </CollapsibleTrigger>
      <CollapsibleContent className="pl-5">
        <Entries entries={entries} />
      </CollapsibleContent>
    </Collapsible>
  );
}

function Entries({ entries }: { entries: IndexedResource[] }) {
  return (
    <ul className="grid gap-x-8 @3xl/admin:grid-cols-2">
      {entries.map(({ resource, title }) => (
        <li key={resource.id} className="border-b">
          <ResourceLink resource={resource} title={title} />
        </li>
      ))}
    </ul>
  );
}

function ResourceLink({ resource, title }: { resource: Resource; title: string }) {
  const t = useText();
  const { pageOf } = useApi();
  const { missingParameters, children, recordAddress } = resource;
  const isUnlisted = resource.kind === 'records' && !hasList(resource);
  const hint =
    missingParameters.length > 0
      ? t.needsValues(missingParameters.join(', '))
      : isUnlisted
        ? t.openedBy(recordParametersOf(resource.id, recordAddress!)[0])
        : children.length > 0 && t.relatedCount(children.length);
  return (
    <Link
      to={pageOf(resource.id)}
      className="group/link flex min-w-0 flex-col gap-0.5 rounded-md py-2.5 outline-none focus-visible:ring-3 focus-visible:ring-ring"
    >
      <span className="font-medium group-hover/link:text-primary">{title}</span>
      <span className="font-mono text-xs wrap-anywhere text-muted-foreground">{resource.id}</span>
      {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
    </Link>
  );
}

function ActionsLink({ group }: { group: ActionGroup }) {
  const t = useText();
  const { groupPageOf } = useApi();
  return (
    <Link to={groupPageOf(group.tag)} className="group/link flex min-w-0 flex-col gap-0.5 rounded-md py-2.5 outline-none focus-visible:ring-3 focus-visible:ring-ring">
      <span className="font-medium group-hover/link:text-primary">{t.actions}</span>
      <span className="text-xs text-muted-foreground">{t.actionCount(group.actions.length)}</span>
    </Link>
  );
}

function LeftOut({ operations }: { operations: UnassignedOperation[] }) {
  const t = useText();
  const groups = useMemo(() => [...Map.groupBy(operations, ({ reason }) => reason)].sort(([, a], [, b]) => b.length - a.length), [operations]);
  return (
    <Collapsible className="border-t pt-4">
      <CollapsibleTrigger render={<Button variant="ghost" className="group/trigger -ml-2.5 h-auto min-h-8 whitespace-normal text-left" />}>
        <ChevronRightIcon data-icon="inline-start" className="transition-transform group-aria-expanded/trigger:rotate-90" />
        {t.leftOut(operations.length)}
      </CollapsibleTrigger>
      <CollapsibleContent className="flex flex-col gap-6 pt-3 pl-5">
        <p className="text-muted-foreground">{t.leftOutHint}</p>
        {groups.map(([reason, grouped]) => (
          <ReasonGroup key={reason} reason={reason} operations={grouped} />
        ))}
      </CollapsibleContent>
    </Collapsible>
  );
}

function ReasonGroup({ reason, operations }: { reason: UnassignedReason; operations: UnassignedOperation[] }) {
  const t = useText();
  const [showsAll, setShowsAll] = useState(false);
  const shown = showsAll ? operations : operations.slice(0, MOST_LISTED);
  return (
    <section className="flex flex-col items-start gap-1.5">
      <h3 className="font-medium">{t.reasons[reason]}</h3>
      <ul className="flex flex-col gap-0.5 font-mono text-xs text-muted-foreground">
        {shown.map(({ operation: { method, path } }) => (
          <li key={`${method} ${path}`} className="wrap-anywhere">
            {method} {path}
          </li>
        ))}
      </ul>
      {shown.length < operations.length && (
        <Button variant="link" className="px-0" onClick={() => setShowsAll(true)}>
          {t.showAll(operations.length)}
        </Button>
      )}
    </section>
  );
}
