import type { ReactNode } from 'react';
import { useEffect } from 'react';
import { ProductMark } from '~/shared/ui/product-mark';
import { useText } from '~/shared/lib/language';

export function SitePage({ title, hint, isWide, children }: { title: string; hint: string; isWide?: boolean; children: ReactNode }) {
  const t = useText();
  useEffect(() => {
    document.title = `${title} - OpenAPI REST Admin`;
  }, [title]);
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex h-11 items-center gap-4 px-3">
        <a href="/" className="flex min-w-0 items-center gap-2 font-semibold">
          <ProductMark />
          <span className="truncate">OpenAPI REST Admin</span>
        </a>
        <a href="/" className="ml-auto shrink-0 text-muted-foreground underline decoration-current/35 underline-offset-3 hover:text-foreground">
          {t.allApis}
        </a>
      </header>
      <main className="flex-1 bg-background shadow-sheet sm:mx-2 sm:mb-2 sm:rounded-xl">
        <div className={`mx-auto flex w-full flex-col gap-6 px-4 py-8 ${isWide ? 'max-w-5xl' : 'max-w-2xl'}`}>
          <div className="flex max-w-prose flex-col gap-2">
            <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
            <p className="text-muted-foreground">{hint}</p>
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}
