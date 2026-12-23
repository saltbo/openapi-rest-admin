import type { ReactNode } from 'react';
import { useEffect } from 'react';
import { useText } from '~/shared/lib/language';
import { ProductMark } from '~/shared/ui/product-mark';

export function SitePage({ title, hint, isWide, children }: { title: string; hint: string; isWide?: boolean; children: ReactNode }) {
  const t = useText();
  useEffect(() => {
    document.title = `${title} - OpenAPI REST Admin`;
  }, [title]);
  return (
    <>
      <header data-frame className="flex h-12 items-center gap-4 bg-background px-4 text-foreground">
        <a href="/" className="flex min-w-0 items-center gap-2.5 font-semibold">
          <ProductMark />
          <span className="truncate">OpenAPI REST Admin</span>
        </a>
        <a href="/" className="follow ml-auto shrink-0">
          {t.allApis}
        </a>
      </header>
      <main className={`flex w-full flex-col gap-6 px-4 py-6 sm:px-8 ${isWide ? '' : 'max-w-2xl'}`}>
        <div className="flex max-w-prose flex-col gap-2">
          <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
          <p className="text-muted-foreground">{hint}</p>
        </div>
        {children}
      </main>
    </>
  );
}
