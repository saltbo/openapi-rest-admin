import { Fragment, type ReactNode } from 'react';
import { Link } from 'react-router';
import { parentRecordOf, PathParamResolver, type Resource, useApi } from '~/shared/api';
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbSeparator } from '~/shared/ui/breadcrumb';
import { CopyButton } from '~/shared/ui/copy-button';
import { FieldName, useApiNames } from '~/shared/ui/field-name';
import { PageHeading } from '~/shared/ui/page-heading';
import { PlainValue } from './FieldValue';
import type { Fact } from './fields';

interface HeadingProps {
  resource: Resource;
  address: string;
  showsRecord?: boolean;
  title: string;
  identifier?: string;
  facts?: Fact[];
  tabs?: ReactNode;
  children?: ReactNode;
}

export function Heading({ resource, address, showsRecord = false, title, identifier, facts = [], tabs, children }: HeadingProps) {
  const trail = trailOf(resource, address, showsRecord);
  const { pageOf } = useApi();
  const showsApiNames = useApiNames();
  const place = decodeURI(address);
  return (
    <PageHeading
      title={title}
      hint={place}
      tabs={tabs}
      actions={children}
      above={
        trail.length > 0 && (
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
        )
      }
    >
      {identifier !== undefined && (
        <p className="flex items-center gap-1 font-mono text-xs text-muted-foreground">
          <span className="wrap-anywhere">{identifier}</span>
          <CopyButton value={identifier} />
        </p>
      )}
      {showsApiNames && <p className="font-mono text-xs wrap-anywhere text-muted-foreground">{place}</p>}
      {facts.length > 0 && (
        <dl className="flex flex-wrap items-center gap-x-6 gap-y-1.5 pt-1">
          {facts.map(({ name, value, schema }) => (
            <div key={name} className="flex items-center gap-2">
              <dt className="text-xs text-muted-foreground">
                <FieldName name={name.split('.').at(-1)!} />
              </dt>
              <dd className="[--secondary:var(--background)]">
                <PlainValue name={name} value={value} schema={schema} />
              </dd>
            </div>
          ))}
        </dl>
      )}
    </PageHeading>
  );
}

function trailOf(resource: Resource, address: string, showsRecord: boolean): { name: string; to: string }[] {
  const at = (template: string) => PathParamResolver.buildPath(template, PathParamResolver.extractPathParams(address, template));
  const own = showsRecord ? [{ name: resource.title, to: at(resource.id) }] : [];
  const { parent } = resource;
  if (!parent) return own;
  const record = parentRecordOf(resource, address);
  return [...trailOf(parent, address, true), ...(record ? [{ name: record.name, to: record.page }] : []), ...own];
}
