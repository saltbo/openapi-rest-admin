import { site } from '~/shared/config/site';
import { useText } from '~/shared/lib/language';
import { SitePage } from './SitePage';

export function SourcesPage() {
  const t = useText();
  return (
    <SitePage title={t.sourcesTitle} hint={t.sourcesHint(site.retrieved)} isWide>
      <ul>
        {site.presets.map(({ id, name, source, license, licenseText }) => (
          <li key={id} className="flex flex-col gap-1 border-b py-3">
            <h2 className="font-medium">
              {name} <span className="font-normal text-muted-foreground">{site.coverage[id].version}</span>
            </h2>
            <p>
              {t.licence}: {licenseText ? <a href={`/apis/${id}/LICENSE.txt`} className="text-primary underline underline-offset-4">{license}</a> : license}
            </p>
            <a href={source} className="font-mono text-xs wrap-anywhere text-primary underline underline-offset-4">
              {source}
            </a>
          </li>
        ))}
      </ul>
    </SitePage>
  );
}
