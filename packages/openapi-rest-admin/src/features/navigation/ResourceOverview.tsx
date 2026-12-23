import { ChevronRightIcon } from 'lucide-react';
import { type ReactNode, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { type ActionGroup, type DocumentProblem, hasList, recordParametersOf, type Resource, type UnassignedOperation, useApi } from '~/shared/api';
import { useText } from '~/shared/lib/language';
import { titleOfTag } from '~/shared/lib/names';
import { Button } from '~/shared/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '~/shared/ui/collapsible';
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '~/shared/ui/empty';
import { groupByTag, type IndexedResource, indexResources, standsAlone, type ResourceGroup } from './resourceIndex';

const MOST_LISTED = 50;
const MOST_OPEN_ENTRIES = 200;

export function ResourceOverview() {
  const t = useText();
  const { parser } = useApi();
  const groups = useMemo(() => groupByTag(indexResources(parser.getResources()), parser.getActionGroups()), [parser]);
  const alone = groups.filter(standsAlone);
  const others = groups.filter((group) => !alone.includes(group));
  const isLarge = groups.reduce((count, { entries }) => count + entries.length, 0) > MOST_OPEN_ENTRIES;
  const unassigned = parser.getUnassignedOperations();
  const unusedRules = parser.getUnusedRules();
  return (
    <div className="flex flex-col gap-6">
      {groups.length === 0 ? (
        <Empty className="flex-none rounded-none border-t border-solid py-20">
          <EmptyHeader>
            <EmptyTitle>{t.noResources}</EmptyTitle>
            <EmptyDescription>{t.noResourcesHint}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="flex flex-col gap-6">
          {alone.length > 0 && <Entries entries={alone.flatMap((group) => group.entries)} />}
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
              <section key={group.key} aria-label={titleOfTag(group.tag) || t.other} className="flex flex-col gap-1.5">
                {(group.tag || groups.length > 1) && <h2 className="px-4 font-semibold @4xl/admin:px-6">{titleOfTag(group.tag) || t.other}</h2>}
                <GroupContent group={group} />
              </section>
            ))
          )}
        </div>
      )}
      {(unassigned.length > 0 || unusedRules.length > 0) && (
        <div className="flex flex-col items-start gap-1 px-4 pt-2 @4xl/admin:px-6">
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
      <CollapsibleTrigger render={<Button variant="ghost" size="sm" className="group/trigger mx-1.5 text-muted-foreground aria-expanded:bg-transparent aria-expanded:hover:bg-muted @4xl/admin:mx-3.5" />}>
        <ChevronRightIcon data-icon="inline-start" className="transition-transform group-aria-expanded/trigger:rotate-90" />
        {label}
      </CollapsibleTrigger>
      <CollapsibleContent className="flex flex-col gap-1.5 pt-1 pb-3">
        {children}
      </CollapsibleContent>
    </Collapsible>
  );
}

const ROW =
  'relative grid items-baseline gap-x-6 px-4 py-2 hover:bg-muted @3xl/page:grid-cols-[minmax(0,1.1fr)_minmax(0,1.7fr)_14rem_minmax(0,0.8fr)] @4xl/admin:px-6';
const LINK =
  'font-medium wrap-anywhere outline-none hover:text-primary after:absolute after:inset-0 focus-visible:after:rounded-md focus-visible:after:ring-3 focus-visible:after:ring-ring focus-visible:after:ring-inset';

function Entries({ entries }: { entries: IndexedResource[] }) {
  return (
    <ul className="divide-y border-y">
      {entries.map((entry) => (
        <Entry key={entry.resource.id} {...entry} />
      ))}
    </ul>
  );
}

function Entry({ resource, title }: IndexedResource) {
  const t = useText();
  const { pageOf } = useApi();
  const { missingParameters, children, recordAddress, operations } = resource;
  const isUnlisted = resource.kind === 'records' && !hasList(resource);
  const hint =
    missingParameters.length > 0
      ? t.needsValues(missingParameters.join(', '))
      : isUnlisted
        ? t.openedBy(recordParametersOf(resource.id, recordAddress!)[0])
        : children.length > 0 && t.relatedCount(children.length);
  const abilities = [
    [operations.list ? t.canList : t.viewRecord, operations.list ?? operations.read],
    [t.newRecord, operations.create],
    [t.editRecord, operations.update ?? operations.replace],
    [t.deleteRecord, operations.delete],
  ] as const;
  return (
    <li className={ROW}>
      <Link to={pageOf(resource.id)} aria-label={`${title} ${resource.id}`} className={LINK}>
        {title}
      </Link>
      <span className="font-mono text-xs wrap-anywhere text-muted-foreground">{resource.id}</span>
      <span className="flex flex-wrap gap-x-3 text-xs text-muted-foreground @3xl/page:contents">
        <span className="contents @3xl/page:grid @3xl/page:grid-cols-4 @3xl/page:gap-x-0">
          {abilities.map(([name, operation]) => (
            <span key={name} className={operation ? undefined : 'hidden @3xl/page:inline'}>
              {operation && name}
            </span>
          ))}
        </span>
        <span className="text-xs text-muted-foreground empty:hidden">{hint}</span>
      </span>
    </li>
  );
}

function ActionsLink({ group }: { group: ActionGroup }) {
  const t = useText();
  const { groupPageOf } = useApi();
  return (
    <div className={`${ROW} -mt-1.5 border-b`}>
      <Link to={groupPageOf(group.tag)} className={LINK}>
        {t.actions}
      </Link>
      <span className="text-xs text-muted-foreground">{t.actionCount(group.actions.length)}</span>
    </div>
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
