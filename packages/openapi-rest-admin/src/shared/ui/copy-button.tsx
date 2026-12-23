import { CheckIcon, CopyIcon } from 'lucide-react';
import { useState } from 'react';
import { useText } from '~/shared/lib/language';
import { Button } from './button';

export function CopyButton({ value }: { value: string }) {
  const t = useText();
  const [isCopied, setIsCopied] = useState(false);
  if (!navigator.clipboard) return null;
  const copy = () =>
    void navigator.clipboard.writeText(value).then(
      () => setIsCopied(true),
      () => setIsCopied(false),
    );
  return (
    <>
      <Button variant="ghost" size="icon-xs" aria-label={t.copyValue(value)} title={t.copyValue(value)} onClick={copy} onBlur={() => setIsCopied(false)}>
        {isCopied ? <CheckIcon /> : <CopyIcon />}
      </Button>
      <span role="status" className="sr-only">
        {isCopied && t.copied}
      </span>
    </>
  );
}
