import { Fragment, type ReactNode } from 'react';
import { Link } from 'react-router';
import { missingValuesOf, PathParamResolver, type Resource, useApi } from '~/shared/api';
import { titleOf } from '~/shared/lib/names';
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbSeparator } from '~/shared/ui/breadcrumb';

interface HeadingProps {
  resource: Resource;
  address: string;
  showsRecord?: boolean;
  title: string;
  detail?: ReactNode;
  children?: ReactNode;
}

export function Heading({ resource, address, showsRecord = false, title, detail, children }: HeadingProps) {
  const trail = trailOf(resource, address, showsRecord);
  const { pageOf } = useApi();
  return (
    <header className="flex flex-col gap-2">
      {trail.length > 0 && (
        <Breadcrumb>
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
      )}
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold tracking-tight wrap-anywhere">{title}</h1>
          {detail && <div className="mt-0.5 font-mono text-xs wrap-anywhere text-muted-foreground">{detail}</div>}
        </div>
        <div className="flex flex-wrap items-center gap-2">{children}</div>
      </div>
    </header>
  );
}

function trailOf(resource: Resource, address: string, showsRecord: boolean): { name: string; to: string }[] {
  const at = (template: string) => PathParamResolver.buildPath(template, PathParamResolver.extractPathParams(address, template));
  const own = showsRecord ? [{ name: titleOf(resource.name), to: at(resource.id) }] : [];
  const { parent } = resource;
  if (!parent) return own;
  const record = parent.recordAddress && missingValuesOf(parent.recordAddress, address).length === 0 && at(parent.recordAddress);
  return [
    ...trailOf(parent, address, true),
    ...(record ? [{ name: decodeURIComponent(record.slice(record.lastIndexOf('/') + 1)), to: record }] : []),
    ...own,
  ];
}
