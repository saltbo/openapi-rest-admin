import { useText } from '~/shared/lib/language';
import { Button } from '~/shared/ui/button';
import { ProductMark } from '~/shared/ui/product-mark';

export function NotLoaded() {
  const t = useText();
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col items-start justify-center gap-4 p-4">
      <ProductMark />
      <h1 className="text-2xl font-semibold tracking-tight">OpenAPI REST Admin</h1>
      <p role="alert">{t.notLoaded}</p>
      <Button onClick={() => location.reload()}>{t.retry}</Button>
    </main>
  );
}
