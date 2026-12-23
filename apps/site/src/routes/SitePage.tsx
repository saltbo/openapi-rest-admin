import type { ReactNode } from 'react';
import { useEffect } from 'react';
import { useText } from '~/shared/lib/language';
import { ProductMark } from '~/shared/ui/product-mark';

export function SitePage({ title, hint, isWide, children }: { title: string; hint: string; isWide?: boolean; children: ReactNode }) {
  const t = useText();
  const width = isWide ? 'max-w-5xl' : 'max-w-2xl';
  useEffect(() => {
    document.title = `${title} - OpenAPI REST Admin`;
  }, [title]);
  return (
    <>
      <header className="flex h-(--header) items-center gap-4 px-4 sm:px-5">
        <a href="/" className="flex min-w-0 items-center gap-2.5 rounded-lg px-1.5 py-1 font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring">
          <ProductMark />
          <span className="truncate">OpenAPI REST Admin</span>
        </a>
        <a href="/" className="ml-auto shrink-0 rounded-md font-medium underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring">
          {t.allApis}
        </a>
      </header>
      <main className={`mx-auto flex w-full flex-col gap-7 px-4 pt-5 pb-10 ${width}`}>
        <div className="flex max-w-[68ch] flex-col gap-2">
          <h1 className="text-2xl font-semibold tracking-tight text-balance wrap-anywhere">{title}</h1>
          <p className="text-muted-foreground">{hint}</p>
        </div>
        <div className="rounded-2xl bg-background p-4 shadow-sheet sm:p-7">{children}</div>
      </main>
    </>
  );
}
