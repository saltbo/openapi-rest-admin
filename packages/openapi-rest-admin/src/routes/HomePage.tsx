import { Link } from 'react-router';
import { ResourceOverview } from '~/features/navigation';
import { recordPageOf, useApi } from '~/shared/api';
import { useText } from '~/shared/lib/language';
import { Markdown } from '~/shared/ui/markdown';
import { ServiceMark } from '~/shared/ui/marks';
import { PageHeading } from '~/shared/ui/page-heading';

const MOST_RECENT = 6;

export function HomePage() {
  const t = useText();
  const { parser, serviceId, serviceName } = useApi();
  const { title, version, description } = parser.getDocumentInfo();
  return (
    <div className="flex flex-col gap-8">
      <PageHeading title={title} mark={<ServiceMark id={serviceId} name={serviceName} size="lg" className="hidden @xl/admin:inline-flex" />}>
        <p className="text-xs text-muted-foreground">{t.apiVersion(version)}</p>
        {description && <Markdown text={description} className="max-h-32 max-w-[68ch] overflow-y-auto pt-1" />}
      </PageHeading>
      <RecentRecords />
      <ResourceOverview />
    </div>
  );
}

function RecentRecords() {
  const t = useText();
  const { openedRecords, parser, pageOf } = useApi();
  const recent = openedRecords.latest().slice(0, MOST_RECENT);
  if (recent.length === 0) return null;
  return (
    <section aria-label={t.recentlyOpened} className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold">{t.recentlyOpened}</h2>
      <ul className="flex flex-wrap gap-2.5">
        {recent.map(({ page, record }) => {
          const resource = parser.locate(page)?.resource;
          return (
            resource && (
              <li key={`${page} ${record}`} className="max-w-full">
                <Link
                  to={pageOf(recordPageOf(resource, page, record))}
                  className="flex min-w-0 flex-col rounded-xl bg-background px-4 py-2.5 shadow-sheet outline-none hover:bg-wash hover:text-wash-foreground focus-visible:ring-3 focus-visible:ring-ring"
                >
                  <span className="truncate font-medium">{record}</span>
                  <span className="truncate text-xs text-muted-foreground">{resource.title}</span>
                </Link>
              </li>
            )
          );
        })}
      </ul>
    </section>
  );
}
