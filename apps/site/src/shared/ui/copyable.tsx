import { useState } from 'react';
import { useText } from '~/shared/lib/language';
import { Button } from './button';

export function Copyable({ label, text }: { label: string; text: string }) {
  const t = useText();
  const [copied, setCopied] = useState<string>();
  const copy = async () => {
    await navigator.clipboard.writeText(text);
    setCopied(text);
  };
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="font-medium">{label}</span>
        <Button variant="outline" size="sm" aria-label={`${t.copy}: ${label}`} onClick={copy}>
          <span aria-live="polite">{copied === text ? t.copied : t.copy}</span>
        </Button>
      </div>
      <pre aria-label={label} role="region" tabIndex={0} className="max-h-72 overflow-auto rounded-lg border bg-muted p-3 font-mono text-xs">
        {text}
      </pre>
    </div>
  );
}
