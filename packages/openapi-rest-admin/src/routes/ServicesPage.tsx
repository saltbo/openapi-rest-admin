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
    <ConsoleFrame lead={<ConsoleLead title={title} services={services} />} isFull>
      <div className="flex flex-col gap-3 px-4 pt-6 pb-6 @4xl/admin:px-6 @4xl/admin:pt-8">
        <h1 className="text-2xl font-semibold tracking-tight">{introduction ? title : t.services}</h1>
        {introduction && <Markdown text={introduction} className="max-w-[72ch] gap-2 text-sm/6" followsPageLinks />}
      </div>
      <ServiceList services={services} />
    </ConsoleFrame>
  );
}
