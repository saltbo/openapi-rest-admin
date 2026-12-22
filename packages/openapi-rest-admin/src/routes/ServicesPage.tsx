import { type ServiceEntry, ServiceList } from '~/features/services';
import { useText } from '~/shared/lib/language';
import { ConsoleFrame } from './ConsoleFrame';
import { ConsoleLead } from './ConsoleLead';
import { useDocumentTitle } from './useDocumentTitle';

export function ServicesPage({ title, services }: { title: string; services: ServiceEntry[] }) {
  const t = useText();
  useDocumentTitle(title);
  return (
    <ConsoleFrame lead={<ConsoleLead title={title} services={services} />}>
      <div className="flex flex-col gap-6">
        <h1 className="text-xl font-semibold tracking-tight">{t.services}</h1>
        <ServiceList services={services} />
      </div>
    </ConsoleFrame>
  );
}
