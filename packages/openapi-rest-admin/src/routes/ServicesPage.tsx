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
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-3">
          <h1 className="text-xl font-semibold tracking-tight">{introduction ? title : t.services}</h1>
          {introduction && <Markdown text={introduction} className="max-w-prose gap-3 text-base" followsPageLinks />}
        </div>
        <ServiceList services={services} />
      </div>
    </ConsoleFrame>
  );
}
