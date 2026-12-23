import { cn } from 'cn';
import { ChevronRightIcon, PlusIcon } from 'lucide-react';
import { type ReactNode, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { type ActionGroup, type DocumentProblem, hasList, recordParametersOf, type Resource, type UnassignedOperation, useApi } from '~/shared/api';
import { useText } from '~/shared/lib/language';
import { titleOfTag } from '~/shared/lib/names';
import { Button, buttonVariants } from '~/shared/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '~/shared/ui/collapsible';
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '~/shared/ui/empty';
import { useApiNames } from '~/shared/ui/field-name';
import { chiefOf, groupByTag, type IndexedResource, indexResources, repeatedTitles, standsAlone, type ResourceGroup } from './resourceIndex';

const MOST_LISTED = 50;
const MOST_OPEN_ENTRIES = 200;

export function ResourceOverview() {
  const t = useText();
  const { parser } = useApi();
  const entries = useMemo(() => indexResources(parser.getResources()), [parser]);
  const groups = useMemo(() => groupByTag(entries, parser.getActionGroups()), [entries, parser]);
  const chief = useMemo(() => chiefOf(entries), [entries]);
  const leading = entries.filter(({ resource }) => resource.comesFirst && !resource.parent);
  const first = leading.length > 0 ? leading : chief;
  const alone = groups.filter((group) => standsAlone(group) && !leading.includes(group.entries[0]));
  const others = groups.filter((group) => !standsAlone(group));
  const isLarge = groups.reduce((count, { entries }) => count + entries.length, 0) > MOST_OPEN_ENTRIES;
  const unassigned = parser.getUnassignedOperations();
  const unusedRules = parser.getUnusedRules();
  return (
    <div className="flex flex-col gap-10">
      {groups.length === 0 ? (
        <Empty className="flex-none rounded-2xl bg-background py-12 shadow-sheet">
          <EmptyHeader>
            <EmptyTitle>{t.noResources}</EmptyTitle>
            <EmptyDescription>{t.noResourcesHint}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="flex flex-col gap-8">
          {first.length > 0 && (
            <section aria-label={t.startHere} className="flex flex-col gap-2 rounded-2xl bg-background px-4 py-4 shadow-sheet @4xl/admin:px-6">
              <h2 className="text-lg font-semibold">{t.startHere}</h2>
              <Entries entries={first} />
            </section>
          )}
          {alone.length > 0 && (
            <div className={cn(first.length === 0 && 'rounded-2xl bg-background px-4 py-4 shadow-sheet @4xl/admin:px-6')}>
              <Entries entries={alone.flatMap((group) => group.entries)} />
            </div>
          )}
          {isLarge ? (
            <div className="flex flex-col gap-0.5">
              {others.map((group) => (
                <Closed key={group.key} label={`${titleOfTag(group.tag) || t.other} (${group.entries.length + group.details.length + Number(group.actions !== undefined)})`}>
                  <GroupContent group={group} />
                </Closed>
              ))}
            </div>
          ) : (
            others.map((group) => (
              <section key={group.key} aria-label={titleOfTag(group.tag) || t.other} className="grid gap-x-8 gap-y-2 @5xl/admin:grid-cols-[11rem_minmax(0,1fr)]">
                {(group.tag || groups.length > 1) && <h2 className="text-base font-semibold @5xl/admin:pt-2">{titleOfTag(group.tag) || t.other}</h2>}
                <div className="col-start-1 flex min-w-0 flex-col gap-1 @5xl/admin:col-start-2">
                  <GroupContent group={group} />
                </div>
              </section>
            ))
          )}
        </div>
      )}
      {(unassigned.length > 0 || unusedRules.length > 0) && (
        <div className="flex flex-col items-start gap-1 pt-2">
          {unassigned.length > 0 && <LeftOut operations={unassigned} />}
          {unusedRules.length > 0 && <UnusedRules rules={unusedRules} />}
        </div>
      )}
    </div>
  );
}

function GroupContent({ group: { entries, details, actions } }: { group: ResourceGroup }) {
  const t = useText();
  return (
    <>
      {entries.length > 0 && <Entries entries={entries} />}
      {details.length > 0 && (
        <Closed label={`${t.settingsAndDetails} (${details.length})`}>
          <Entries entries={details} />
        </Closed>
      )}
      {actions && <ActionsLink group={actions} />}
    </>
  );
}

function Closed({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Collapsible>
      <CollapsibleTrigger render={<Button variant="ghost" className="group/trigger -ml-2.5 text-foreground" />}>
        <ChevronRightIcon data-icon="inline-start" className="transition-transform group-aria-expanded/trigger:rotate-90" />
        {label}
      </CollapsibleTrigger>
      <CollapsibleContent className="pl-5">
        {children}
      </CollapsibleContent>
    </Collapsible>
  );
}

function Entries({ entries }: { entries: IndexedResource[] }) {
  const repeated = repeatedTitles(entries);
  return (
    <ul className="-mx-3 grid gap-x-2 @2xl/admin:grid-cols-2 @6xl/admin:grid-cols-3">
      {entries.map(({ resource, title }) => (
        <li key={resource.id} className="flex items-center rounded-xl pr-2 has-[a:hover]:bg-wash">
          <ResourceLink resource={resource} title={title} showsAddress={repeated.has(title)} />
          {canCreateHere(resource) && <NewLink resource={resource} title={title} />}
        </li>
      ))}
    </ul>
  );
}

const canCreateHere = ({ kind, operations, missingParameters }: Resource) => kind === 'records' && operations.create !== undefined && missingParameters.length === 0;

function NewLink({ resource, title }: { resource: Resource; title: string }) {
  const t = useText();
  const { pageOf } = useApi();
  return (
    <Link to={`${pageOf(resource.id)}?panel=new`} aria-label={t.newIn(title)} title={t.newIn(title)} className={cn(buttonVariants({ variant: 'ghost', size: 'icon' }), 'text-primary hover:bg-background')}>
      <PlusIcon />
    </Link>
  );
}

const ENTRY = 'group/link flex min-w-0 flex-1 flex-col rounded-xl px-3 py-2 outline-none focus-visible:ring-3 focus-visible:ring-ring';

function ResourceLink({ resource, title, showsAddress }: { resource: Resource; title: string; showsAddress: boolean }) {
  const t = useText();
  const showsApiNames = useApiNames();
  const { pageOf } = useApi();
  const { kind, missingParameters, children, operations, recordAddress } = resource;
  const isUnlisted = kind === 'records' && !hasList(resource);
  const { abilities } = t;
  const able = t.abilitiesOf(
    [abilities.view, operations.create && abilities.create, (operations.update ?? operations.replace) && abilities.edit, operations.delete && abilities.delete].filter((ability) => typeof ability === 'string'),
  );
  const hint =
    missingParameters.length > 0
      ? t.needsValues(missingParameters.join(', '))
      : isUnlisted
        ? t.openedBy(recordParametersOf(resource.id, recordAddress!)[0])
        : children.length > 0 && t.relatedCount(children.length);
  return (
    <Link to={pageOf(resource.id)} title={resource.id} className={ENTRY}>
      <span className="font-medium group-hover/link:text-wash-foreground">{title}</span>
      {(showsApiNames || showsAddress) && <span className="font-mono text-xs wrap-anywhere text-muted-foreground">{resource.id}</span>}
      <span className="text-xs text-muted-foreground group-hover/link:text-wash-muted">
        {able}
        {hint && <span className="before:mx-1.5 before:content-['·']">{hint}</span>}
      </span>
    </Link>
  );
}

function ActionsLink({ group }: { group: ActionGroup }) {
  const t = useText();
  const { groupPageOf } = useApi();
  return (
    <Link to={groupPageOf(group.tag)} className={cn(ENTRY, '-mx-3 hover:bg-wash')}>
      <span className="font-medium group-hover/link:text-wash-foreground">{t.actions}</span>
      <span className="text-xs text-muted-foreground group-hover/link:text-wash-muted">{t.actionCount(group.actions.length)}</span>
    </Link>
  );
}

function LeftOut({ operations }: { operations: UnassignedOperation[] }) {
  const t = useText();
  const groups = useMemo(() => [...Map.groupBy(operations, ({ reason, message }) => (reason === 'left-out' ? message : t.reasons[reason]))].sort(([, a], [, b]) => b.length - a.length), [operations, t]);
  return (
    <Remark label={t.leftOut(operations.length)} hint={t.leftOutHint}>
      {groups.map(([reason, grouped]) => (
        <ReasonGroup key={reason} reason={reason} operations={grouped} />
      ))}
    </Remark>
  );
}

function UnusedRules({ rules }: { rules: DocumentProblem[] }) {
  const t = useText();
  return (
    <Remark label={t.unusedRules(rules.length)} hint={t.unusedRulesHint}>
      <ul className="flex flex-col gap-1.5 text-xs text-muted-foreground">
        {rules.map(({ at, message }) => (
          <li key={at} className="wrap-anywhere">
            <span className="block">{message}</span>
            <span className="font-mono">{at}</span>
          </li>
        ))}
      </ul>
    </Remark>
  );
}

function Remark({ label, hint, children }: { label: string; hint: string; children: ReactNode }) {
  return (
    <Collapsible>
      <CollapsibleTrigger render={<Button variant="ghost" className="group/trigger -ml-2.5 h-auto min-h-8 whitespace-normal text-left" />}>
        <ChevronRightIcon data-icon="inline-start" className="transition-transform group-aria-expanded/trigger:rotate-90" />
        {label}
      </CollapsibleTrigger>
      <CollapsibleContent className="flex flex-col gap-6 pt-3 pl-5">
        <p className="text-muted-foreground">{hint}</p>
        {children}
      </CollapsibleContent>
    </Collapsible>
  );
}

function ReasonGroup({ reason, operations }: { reason: string; operations: UnassignedOperation[] }) {
  const t = useText();
  const [showsAll, setShowsAll] = useState(false);
  const shown = showsAll ? operations : operations.slice(0, MOST_LISTED);
  return (
    <section className="flex flex-col items-start gap-1.5">
      <h3 className="font-medium">{reason}</h3>
      <ul className="flex flex-col gap-1.5 text-xs text-muted-foreground">
        {shown.map(({ operation: { method, path, summary } }) => (
          <li key={`${method} ${path}`} className="wrap-anywhere">
            {summary && <span className="block">{summary}</span>}
            <span className="font-mono">
              {method} {path}
            </span>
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
