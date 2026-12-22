import { LayoutGridIcon } from 'lucide-react';
import { Link } from 'react-router';
import { type ServiceEntry, ServiceSwitcher } from '~/features/services';
import { useText } from '~/shared/lib/language';
import { Separator } from '~/shared/ui/separator';

interface ConsoleLeadProps {
  title: string;
  services: ServiceEntry[];
  current?: ServiceEntry;
}

export function ConsoleLead({ title, services, current }: ConsoleLeadProps) {
  const t = useText();
  if (!current) {
    return (
      <Link to="/" className="min-w-0 truncate rounded-md px-1 font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring">
        {services.length > 1 ? title : services[0].name}
      </Link>
    );
  }
  return (
    <>
      <Link
        to="/"
        aria-label={t.allServices}
        title={t.allServices}
        className="flex h-8 min-w-8 shrink-0 items-center justify-center gap-2 rounded-lg px-1 text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring"
      >
        <LayoutGridIcon aria-hidden="true" className="size-4" />
        <span className="hidden max-w-48 truncate @4xl/admin:inline">{title}</span>
      </Link>
      <Separator orientation="vertical" className="hidden h-5 data-vertical:self-center @4xl/admin:block" />
      <ServiceSwitcher services={services} current={current} />
    </>
  );
}
