import { type ServiceEntry, ServiceList } from '~/features/services';
import { useText } from '~/shared/lib/language';
import { Markdown } from '~/shared/ui/markdown';
import { Strip } from '~/shared/ui/strip';
import { ConsoleLead } from './ConsoleLead';
import { Frame } from './Frame';
import { Header } from './Header';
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
    <Frame
      header={
        <Header
          lead={<ConsoleLead title={title} services={services} />}
          introduction={introduction && <Markdown text={introduction} className="max-w-prose gap-3 text-muted-foreground [&_a]:text-foreground" followsPageLinks />}
        />
      }
    >
      <Strip title={t.services} />
      <ServiceList services={services} />
    </Frame>
  );
}
