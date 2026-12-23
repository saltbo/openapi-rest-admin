import { site } from '~/shared/config/site';
import { useText } from '~/shared/lib/language';
import { SitePage } from './SitePage';

const LINK = 'text-foreground underline decoration-current/35 underline-offset-3 hover:text-primary';

export function SourcesPage() {
  const t = useText();
  return (
    <SitePage title={t.sourcesTitle} hint={t.sourcesHint(site.retrieved)} isWide>
      <ul className="divide-y border-y">
        {site.presets.map(({ id, name, source, license, licenseText }) => (
          <li key={id} className="grid gap-x-6 gap-y-1 py-2 md:grid-cols-[minmax(0,1fr)_minmax(0,0.8fr)_minmax(0,2.2fr)] md:items-baseline">
            <h2 className="font-semibold wrap-anywhere">
              {name} <span className="font-normal text-muted-foreground">{site.coverage[id].version}</span>
            </h2>
            <p className="text-muted-foreground">
              {t.licence}:{' '}
              {licenseText ? (
                <a href={`/apis/${id}/LICENSE.txt`} className={LINK}>
                  {license}
                </a>
              ) : (
                <span className="text-foreground">{license}</span>
              )}
            </p>
            <a href={source} className={`${LINK} font-mono text-xs wrap-anywhere`}>
              {source}
            </a>
          </li>
        ))}
      </ul>
    </SitePage>
  );
}
