import { Spinner } from './spinner';

export function Opening({ text }: { text: string }) {
  return (
    <div className="flex min-h-[calc(var(--admin-height,100dvh)-var(--header))] items-center justify-center gap-2 text-muted-foreground">
      <Spinner aria-hidden="true" />
      <p role="status">{text}</p>
    </div>
  );
}
