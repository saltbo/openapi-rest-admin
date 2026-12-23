import { Link } from 'react-router';
import { type ServiceEntry, ServiceSwitcher } from '~/features/services';
import { useText } from '~/shared/lib/language';
import { ProductMark } from '~/shared/ui/marks';

interface ConsoleLeadProps {
  title: string;
  services: ServiceEntry[];
  current?: ServiceEntry;
}

export function ConsoleLead({ title, services, current }: ConsoleLeadProps) {
  const t = useText();
  if (!current) {
    return (
      <Link to="/" className="flex min-h-8 min-w-0 items-center gap-2.5 rounded-md px-1 text-base font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring">
        <ProductMark />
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
        className="flex size-8 shrink-0 items-center justify-center rounded-md outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring"
      >
        <ProductMark />
      </Link>
      <span aria-hidden="true" className="h-5 border-l border-input" />
      <ServiceSwitcher services={services} current={current} />
    </>
  );
}
