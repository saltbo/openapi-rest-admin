import { type ServiceEntry, ServiceList } from '~/features/services';
import { useText } from '~/shared/lib/language';
import { Markdown } from '~/shared/ui/markdown';
import { ConsoleFrame } from './ConsoleFrame';
import { ConsoleLead } from './ConsoleLead';
import { useDocumentTitle } from './useDocumentTitle';

interface ServicesPageProps {
  title: string;
  introduction?: string;
  services: ServiceEntry[];
}

export function ServicesPage({ title, introduction, services }: ServicesPageProps) {
  const t = useText();
  useDocumentTitle(title);
  return (
    <ConsoleFrame lead={<ConsoleLead title={title} services={services} />}>
      <div className="flex flex-col gap-9">
        <div className="flex flex-col gap-3">
          <h1 className="text-2xl font-semibold tracking-tight text-balance">{introduction ? title : t.services}</h1>
          {introduction && (
            <Markdown text={introduction} className="max-w-[68ch] gap-3 text-muted-foreground [&>p:first-child]:text-lg [&>p:first-child]:text-foreground" followsPageLinks />
          )}
        </div>
        <ServiceList services={services} />
      </div>
    </ConsoleFrame>
  );
}
