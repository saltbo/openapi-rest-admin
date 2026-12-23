import { useState } from 'react';
import { ResourceOverview } from '~/features/navigation';
import { useApi } from '~/shared/api';
import { useText } from '~/shared/lib/language';
import { Button } from '~/shared/ui/button';
import { Markdown, plainText } from '~/shared/ui/markdown';
import { Strip } from '~/shared/ui/strip';

const FITS_IN_SHORT = 260;

export function HomePage() {
  const t = useText();
  const { title, version, description } = useApi().parser.getDocumentInfo();
  return (
    <>
      <Strip title={title} detail={t.apiVersion(version)} />
      {description && <Description text={description} />}
      <ResourceOverview />
    </>
  );
}

function Description({ text }: { text: string }) {
  const t = useText();
  const [showsAll, setShowsAll] = useState(false);
  const isLong = plainText(text).length > FITS_IN_SHORT;
  return (
    <div className="flex flex-col items-start gap-1 border-b px-4 py-3">
      <Markdown text={text} className={`max-w-prose ${isLong && !showsAll ? 'max-h-14 overflow-hidden' : ''}`} />
      {isLong && (
        <Button variant="link" className="follow h-6 px-0 text-foreground" aria-expanded={showsAll} onClick={() => setShowsAll(!showsAll)}>
          {showsAll ? t.showLess : t.showWhole}
        </Button>
      )}
    </div>
  );
}
