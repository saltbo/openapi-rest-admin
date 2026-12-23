import { cn } from 'cn';
import { ChevronRightIcon, EyeIcon, PencilIcon, PlusIcon, Rows3Icon, Trash2Icon } from 'lucide-react';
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
  const count = groups.reduce((sum, { entries, details }) => sum + entries.length + details.length, 0);
  return (
    <div className="flex flex-col">
      {groups.length === 0 ? (
        <Empty className="py-16">
          <EmptyHeader>
            <EmptyTitle className="text-base font-semibold">{t.noResources}</EmptyTitle>
            <EmptyDescription>{t.noResourcesHint}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <>
          <Legend count={count} />
          <div className="gap-x-6 px-4 pt-4 @2xl/main:columns-2 @6xl/main:columns-3">
            {alone.length > 0 && (
              <Block>
                <Entries entries={alone.flatMap((group) => group.entries)} />
              </Block>
            )}
            {others.map((group) => (
              <Block key={group.key} title={group.tag || groups.length > 1 ? titleOfTag(group.tag) || t.other : undefined} count={group.entries.length + group.details.length + Number(group.actions !== undefined)} isClosed={isLarge}>
                <GroupContent group={group} />
              </Block>
            ))}
          </div>
        </>
      )}
      {(unassigned.length > 0 || unusedRules.length > 0) && (
        <div className="flex flex-col items-start gap-1 border-t px-4 py-3">
          {unassigned.length > 0 && <LeftOut operations={unassigned} />}
          {unusedRules.length > 0 && <UnusedRules rules={unusedRules} />}
        </div>
      )}
    </div>
  );
}

const SHORT = 12;

function Block({ title, count = 0, isClosed = false, children }: { title?: string; count?: number; isClosed?: boolean; children: ReactNode }) {
  const heading = (
    <>
      <span className="min-w-0 truncate">{title}</span>
      <span className="ml-auto font-normal text-muted-foreground tabular-nums">{count}</span>
    </>
  );
  if (!title) return <div className="mb-5 break-inside-avoid border-t-2 border-foreground">{children}</div>;
  if (isClosed) {
    return (
      <Collapsible className="mb-2 break-inside-avoid border-t-2 border-foreground">
        <CollapsibleTrigger render={<Button variant="ghost" className="group/trigger w-full justify-start px-1 font-semibold aria-expanded:bg-transparent" />}>
          <ChevronRightIcon data-icon="inline-start" className="transition-transform group-aria-expanded/trigger:rotate-90" />
          {heading}
        </CollapsibleTrigger>
        <CollapsibleContent className="pb-3">{children}</CollapsibleContent>
      </Collapsible>
    );
  }
  return (
    <section aria-label={title} className={cn('mb-5 border-t-2 border-foreground', count <= SHORT && 'break-inside-avoid')}>
      <h2 className="flex h-8 break-inside-avoid break-after-avoid items-center gap-2 px-1 font-semibold">{heading}</h2>
      {children}
    </section>
  );
}

function GroupContent({ group: { entries, details, actions } }: { group: ResourceGroup }) {
  const t = useText();
  return (
    <>
      {entries.length > 0 && <Entries entries={entries} />}
      {actions && <ActionsLink group={actions} />}
      {details.length > 0 && (
        <Collapsible>
          <CollapsibleTrigger render={<Button variant="ghost" size="sm" className="group/trigger w-full justify-start rounded-none border-t border-t-border px-1 text-sm font-normal text-muted-foreground aria-expanded:bg-transparent" />}>
            <ChevronRightIcon data-icon="inline-start" className="transition-transform group-aria-expanded/trigger:rotate-90" />
            {t.settingsAndDetails} ({details.length})
          </CollapsibleTrigger>
          <CollapsibleContent>
            <Entries entries={details} />
          </CollapsibleContent>
        </Collapsible>
      )}
    </>
  );
}

const ABILITIES = ['list', 'read', 'create', 'edit', 'delete'] as const;
type Ability = (typeof ABILITIES)[number];

const ICONS = { list: Rows3Icon, read: EyeIcon, create: PlusIcon, edit: PencilIcon, delete: Trash2Icon } satisfies Record<Ability, unknown>;

function abilitiesOf({ operations }: Resource): Record<Ability, boolean> {
  const { list, read, create, update, replace, delete: remove } = operations;
  return { list: Boolean(list), read: Boolean(read), create: Boolean(create), edit: Boolean(update ?? replace), delete: Boolean(remove) };
}

function Legend({ count }: { count: number }) {
  const t = useText();
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-1 border-b px-4 py-2 text-xs text-muted-foreground">
      <span className="tabular-nums">{t.resourceCount(count)}</span>
      <ul aria-label={t.offers} className="ml-auto flex flex-wrap gap-x-4 gap-y-1">
        {ABILITIES.map((ability) => {
          const Icon = ICONS[ability];
          return (
            <li key={ability} className="flex items-center gap-1.5">
              <Icon aria-hidden="true" className="size-3.5 text-foreground" />
              {t.can[ability]}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Abilities({ resource }: { resource: Resource }) {
  const t = useText();
  const offered = abilitiesOf(resource);
  return (
    <span className="ml-auto flex shrink-0 items-center gap-1.5">
      <span className="sr-only">{ABILITIES.filter((ability) => offered[ability]).map((ability) => t.can[ability]).join(', ')}</span>
      {ABILITIES.map((ability) => {
        const Icon = ICONS[ability];
        return offered[ability] ? <Icon key={ability} aria-hidden="true" className="size-3.5" /> : <span key={ability} aria-hidden="true" className="mx-1.5 h-px w-0.5 bg-input" />;
      })}
    </span>
  );
}

const LINE = 'group/link flex min-h-8 min-w-0 items-center gap-3 border-t px-1 py-1 outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset pointer-coarse:min-h-11';

function Entries({ entries }: { entries: IndexedResource[] }) {
  return (
    <ul>
      {entries.map(({ resource, title }) => (
        <li key={resource.id} className="break-inside-avoid">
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
    <Link to={pageOf(resource.id)} title={resource.id} className={LINE}>
      <span className="flex min-w-0 flex-wrap items-baseline gap-x-2.5">
        <span className="font-medium wrap-anywhere">{title}</span>
        {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
      </span>
      <Abilities resource={resource} />
    </Link>
  );
}

function ActionsLink({ group }: { group: ActionGroup }) {
  const t = useText();
  const { groupPageOf } = useApi();
  return (
    <Link to={groupPageOf(group.tag)} className={LINE}>
      <span className="font-medium">{t.actions}</span>
      <span className="text-xs text-muted-foreground">{t.actionCount(group.actions.length)}</span>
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
        <Button variant="link" className="follow px-0 text-foreground" onClick={() => setShowsAll(true)}>
          {t.showAll(operations.length)}
        </Button>
      )}
    </section>
  );
}
