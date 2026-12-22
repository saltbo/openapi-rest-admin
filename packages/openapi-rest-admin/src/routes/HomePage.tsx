import { ResourceOverview } from '~/features/navigation';
import { useApi } from '~/shared/api';
import { useText } from '~/shared/lib/language';
import { Markdown } from '~/shared/ui/markdown';

export function HomePage() {
  const t = useText();
  const { title, version, description } = useApi().parser.getDocumentInfo();
  return (
    <div className="flex max-w-5xl flex-col gap-8">
      <header className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
        <p className="text-muted-foreground">{t.apiVersion(version)}</p>
        {description && <Markdown text={description} className="mt-2 max-h-36 max-w-prose overflow-y-auto" />}
      </header>
      <ResourceOverview />
    </div>
  );
}
