import { Fragment, type ReactNode } from 'react';
import { Link } from 'react-router';
import { parentRecordOf, PathParamResolver, type Resource, useApi } from '~/shared/api';
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbSeparator } from '~/shared/ui/breadcrumb';
import { Strip } from '~/shared/ui/strip';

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
    <Strip
      className="sticky top-(--frame-top) z-20"
      title={title}
      detail={detail}
      before={
        trail.length > 0 && (
          <Breadcrumb className="basis-full">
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
      {children}
    </Strip>
  );
}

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
