import { useText } from '~/shared/lib/language';
import { ProductMark } from '~/shared/ui/product-mark';
import { Button } from '~/shared/ui/button';

export function NotLoaded() {
  const t = useText();
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col items-start justify-center gap-4 p-4">
      <h1 className="flex items-center gap-2 text-xl font-semibold tracking-tight">
        <ProductMark />
        OpenAPI REST Admin
      </h1>
      <p role="alert">{t.notLoaded}</p>
      <Button onClick={() => location.reload()}>{t.retry}</Button>
    </main>
  );
}
