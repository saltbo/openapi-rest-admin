import type { ReactNode } from 'react';
import { useOutletContext } from 'react-router';
import { ResourceOverview } from '~/features/navigation';
import { useApi } from '~/shared/api';
import { useText } from '~/shared/lib/language';
import { Markdown } from '~/shared/ui/markdown';
import { ServiceMark } from '~/shared/ui/marks';

export function HomePage() {
  const t = useText();
  const name = useOutletContext<string>();
  const { parser, connection } = useApi();
  const { title, version, description } = parser.getDocumentInfo();
  return (
    <div className="flex flex-col pb-6">
      <header className="flex flex-col gap-4 px-4 pt-6 pb-6 @4xl/admin:px-6">
        <div className="flex items-center gap-3">
          <ServiceMark name={name} isLarge />
          <h1 className="text-xl/7 font-semibold tracking-tight wrap-anywhere">{title}</h1>
        </div>
        {description && <Markdown text={description} className="max-h-24 max-w-[72ch] overflow-y-auto text-muted-foreground" />}
        <dl className="flex flex-wrap gap-x-8 gap-y-2">
          <Fact name={t.versionLabel}>{version}</Fact>
          <Fact name={t.resources}>{parser.getResources().length}</Fact>
          <Fact name={t.server}>
            <span className="font-mono text-xs">{connection.selected.url}</span>
          </Fact>
        </dl>
      </header>
      <ResourceOverview />
    </div>
  );
}

function Fact({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="flex flex-col">
      <dt className="text-xs text-muted-foreground">{name}</dt>
      <dd className="tabular-nums wrap-anywhere">{children}</dd>
    </div>
  );
}
