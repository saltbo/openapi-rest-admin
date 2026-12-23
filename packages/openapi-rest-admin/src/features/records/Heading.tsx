import { cn } from 'cn';
import { Fragment, type ReactNode } from 'react';
import { Link } from 'react-router';
import { parentRecordOf, PathParamResolver, type Resource, useApi } from '~/shared/api';
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbSeparator } from '~/shared/ui/breadcrumb';
import type { Entry } from './FieldValue';
import { ValueChip } from './ValueChip';

interface PlaceProps {
  resource: Resource;
  address: string;
  showsRecord?: boolean;
  children?: ReactNode;
}

export function PageBar({ resource, address, showsRecord = false, title, detail, children }: PlaceProps & { title?: string; detail?: string }) {
  const trail = trailOf(resource, address, showsRecord);
  const { pageOf } = useApi();
  return (
    <header className="flex min-h-12 flex-wrap items-center justify-between gap-x-4 gap-y-2 bg-background px-4 py-2 @4xl/admin:sticky @4xl/admin:top-11 @4xl/admin:z-10 @4xl/admin:rounded-t-xl @4xl/admin:px-5">
      {trail.length > 0 ? (
        <Breadcrumb className="min-w-0">
          <BreadcrumbList>
            {trail.map(({ name, to }, index) => (
              <Fragment key={index}>
                {index > 0 && <BreadcrumbSeparator />}
                <BreadcrumbItem className="wrap-anywhere">
                  <BreadcrumbLink render={<Link to={pageOf(to)} />}>{name}</BreadcrumbLink>
                </BreadcrumbItem>
              </Fragment>
            ))}
          </BreadcrumbList>
        </Breadcrumb>
      ) : title ? (
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-3">
          <TitleText title={title} />
          {detail && <Address text={detail} />}
        </div>
      ) : (
        <Address text={decodeURI(address)} />
      )}
      {children && <div className="flex flex-wrap items-center gap-2 @4xl/admin:ml-auto">{children}</div>}
    </header>
  );
}

export function PageTitle({ title, detail, states = [] }: { title: string; detail?: ReactNode; states?: Entry[] }) {
  return (
    <div className="flex flex-col gap-1 px-4 pt-1 pb-4 @4xl/admin:px-5">
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
        <TitleText title={title} />
        {states.map(({ name, value, schema }) => (
          <span key={name} title={name}>
            <span className="sr-only">{name}: </span>
            <ValueChip value={String(value)} schema={schema} isState />
          </span>
        ))}
      </div>
      {detail && <Address text={detail} />}
    </div>
  );
}

export function Heading({ resource, address, title, detail, children }: Omit<PlaceProps, 'showsRecord'> & { title: string; detail?: string }) {
  return (
    <>
      <PageBar resource={resource} address={address} title={title} detail={detail}>
        {children}
      </PageBar>
      {resource.parent && <PageTitle title={title} detail={detail} />}
    </>
  );
}

export const TitleText = ({ title, className }: { title: string; className?: string }) => <h1 className={cn('text-xl/7 font-semibold tracking-tight wrap-anywhere', className)}>{title}</h1>;

const Address = ({ text }: { text: ReactNode }) => <div className="font-mono text-xs wrap-anywhere text-muted-foreground">{text}</div>;

function trailOf(resource: Resource, address: string, showsRecord: boolean): { name: string; to: string }[] {
  const at = (template: string) => PathParamResolver.buildPath(template, PathParamResolver.extractPathParams(address, template));
  const own = showsRecord ? [{ name: resource.title, to: at(resource.id) }] : [];
  const { parent } = resource;
  if (!parent) return own;
  const record = parentRecordOf(resource, address);
  return [
    ...trailOf(parent, address, true),
    ...(record ? [{ name: record.name, to: record.page }] : []),
    ...own,
  ];
}
