import { site } from '~/shared/config/site';
import { useText } from '~/shared/lib/language';
import { SitePage } from './SitePage';

export function SourcesPage() {
  const t = useText();
  return (
    <SitePage title={t.sourcesTitle} hint={t.sourcesHint(site.retrieved)} isWide>
      <ul className="border-t-2 border-foreground">
        {site.presets.map(({ id, name, source, license, licenseText }) => (
          <li key={id} className="grid gap-x-6 gap-y-1 border-b py-2 md:grid-cols-[minmax(0,16rem)_minmax(0,14rem)_minmax(0,1fr)]">
            <h2 className="font-medium">
              {name} <span className="font-mono text-xs font-normal text-muted-foreground">{site.coverage[id].version}</span>
            </h2>
            <p>
              {t.licence}: {licenseText ? <a href={`/apis/${id}/LICENSE.txt`} className="follow">{license}</a> : license}
            </p>
            <a href={source} className="follow justify-self-start font-mono text-xs wrap-anywhere">
              {source}
            </a>
          </li>
        ))}
      </ul>
    </SitePage>
  );
}
