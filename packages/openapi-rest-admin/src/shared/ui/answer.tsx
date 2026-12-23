import { useQuery } from '@tanstack/react-query';
import { DownloadIcon } from 'lucide-react';
import { cn } from 'cn';
import { useEffect, useState } from 'react';
import { addressOfFile, readAsDataUrl, readText } from '~/shared/lib/files';
import { useLanguage, useText } from '~/shared/lib/language';
import { Button, buttonVariants } from './button';

const PICTURE = /^image\/(png|jpeg|gif|webp)\b/i;
const MOST_BYTES_SHOWN = 1_000_000;
const MOST_BYTES_OF_PICTURE = 10_000_000;
const MOST_LETTERS_SHOWN = 50_000;

export function TextAnswer({ text, label }: { text: string; label?: string }) {
  const t = useText();
  const [showsAll, setShowsAll] = useState(false);
  const isCut = !showsAll && text.length > MOST_LETTERS_SHOWN;
  return (
    <div className="flex w-full flex-col items-start gap-1">
      <pre aria-label={label} dir="auto" className="w-full overflow-x-auto whitespace-pre-wrap wrap-anywhere rounded-lg border bg-muted p-3 font-mono text-xs">
        {isCut ? text.slice(0, MOST_LETTERS_SHOWN) : text}
      </pre>
      {isCut && (
        <Button variant="link" className="follow px-0 text-foreground" onClick={() => setShowsAll(true)}>
          {t.showAllText}
        </Button>
      )}
    </div>
  );
}

export function FileAnswer({ file }: { file: File }) {
  const t = useText();
  const size = useSize(file.size);
  const [address, setAddress] = useState<string>();
  useEffect(() => {
    const url = addressOfFile(file);
    setAddress(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return (
    <div className="flex w-full flex-col items-start gap-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <a href={address} download={file.name} className={cn(buttonVariants({ variant: 'outline' }), 'h-auto min-h-8 max-w-full whitespace-normal wrap-anywhere')}>
          <DownloadIcon data-icon="inline-start" />
          {t.saveFile(file.name)}
        </a>
        <span className="text-muted-foreground">{size}</span>
      </div>
      <Preview file={file} />
    </div>
  );
}

function Preview({ file }: { file: File }) {
  const isPicture = PICTURE.test(file.type);
  const shown = useQuery({
    queryKey: ['preview', file.name, file.size, file.lastModified],
    enabled: file.size <= (isPicture ? MOST_BYTES_OF_PICTURE : MOST_BYTES_SHOWN),
    gcTime: 0,
    queryFn: async () => (isPicture ? { picture: await readAsDataUrl(file) } : { text: await readText(file) }),
  });
  if (!shown.data) return null;
  if ('picture' in shown.data) return <img src={shown.data.picture} alt={file.name} className="max-h-[32rem] max-w-full rounded-lg border" />;
  return shown.data.text === undefined ? null : <TextAnswer text={shown.data.text} label={file.name} />;
}

function useSize(bytes: number): string {
  const language = useLanguage();
  const [unit, value] = bytes < 1000 ? ['byte', bytes] : bytes < 1_000_000 ? ['kilobyte', bytes / 1000] : ['megabyte', bytes / 1_000_000];
  return new Intl.NumberFormat(language, { style: 'unit', unit: unit as string, unitDisplay: 'long', maximumFractionDigits: 1 }).format(value as number);
}
