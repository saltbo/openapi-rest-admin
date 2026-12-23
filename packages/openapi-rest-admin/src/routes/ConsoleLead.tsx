import { Link } from 'react-router';
import { type ServiceEntry, ServiceSwitcher } from '~/features/services';
import { useText } from '~/shared/lib/language';
import { ProductMark, ServiceMark } from '~/shared/ui/marks';

interface ConsoleLeadProps {
  title: string;
  services: ServiceEntry[];
  current?: ServiceEntry;
}

export function ConsoleLead({ title, services, current }: ConsoleLeadProps) {
  const t = useText();
  if (!current) {
    const [first, second] = services;
    return (
      <Link to="/" className="flex min-w-0 items-center gap-2.5 rounded-lg px-1.5 py-1 font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring">
        {second ? <ProductMark /> : <ServiceMark id={first.id} name={first.name} />}
        <span className="truncate">{second ? title : first.name}</span>
      </Link>
    );
  }
  return (
    <>
      <Link
        to="/"
        aria-label={t.allServices}
        title={t.allServices}
        className="flex size-9 shrink-0 items-center justify-center rounded-lg outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring"
      >
        <ProductMark isPlain className="size-5" />
      </Link>
      <ServiceSwitcher services={services} current={current} />
    </>
  );
}
