import type { ReactNode } from 'react';
import { useEffect } from 'react';
import { useText } from '~/shared/lib/language';

export function SitePage({ title, hint, isWide, children }: { title: string; hint: string; isWide?: boolean; children: ReactNode }) {
  const t = useText();
  useEffect(() => {
    document.title = `${title} - OpenAPI REST Admin`;
  }, [title]);
  return (
    <>
      <header className="flex h-12 items-center gap-4 border-b px-4">
        <a href="/" className="truncate font-semibold">
          OpenAPI REST Admin
        </a>
        <a href="/" className="ml-auto shrink-0 text-primary underline underline-offset-4">
          {t.allApis}
        </a>
      </header>
      <main className={`mx-auto flex w-full flex-col gap-6 px-4 py-6 ${isWide ? 'max-w-5xl' : 'max-w-xl'}`}>
        <div className="flex max-w-prose flex-col gap-2">
          <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
          <p className="text-muted-foreground">{hint}</p>
        </div>
        {children}
      </main>
    </>
  );
}
