import { Link } from 'react-router';
import { type ServiceEntry, ServiceSwitcher } from '~/features/services';
import { useText } from '~/shared/lib/language';
import { ProductMark, ServiceMark } from '~/shared/ui/marks';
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
      <Link to="/" className="flex min-w-0 items-center gap-2 rounded-md px-1 py-0.5 font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring">
        {services.length > 1 ? <ProductMark /> : <ServiceMark name={services[0].name} />}
        <span className="truncate">{services.length > 1 ? title : services[0].name}</span>
      </Link>
    );
  }
  return (
    <>
      <Link
        to="/"
        aria-label={t.allServices}
        title={t.allServices}
        className="flex h-8 min-w-8 shrink-0 items-center justify-center gap-2 rounded-lg px-1 text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring"
      >
        <ProductMark />
        <span className="hidden max-w-48 truncate @4xl/admin:inline">{title}</span>
      </Link>
      <Separator orientation="vertical" className="mx-1 hidden h-4 bg-input/50 data-vertical:self-center @4xl/admin:block" />
      <ServiceSwitcher services={services} current={current} />
    </>
  );
}
