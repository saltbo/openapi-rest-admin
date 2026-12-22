import { cn } from 'cn';
import { Link } from 'react-router';
import { useApi } from '~/shared/api';
import { useText } from '~/shared/lib/language';
import { buttonVariants } from '~/shared/ui/button';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from '~/shared/ui/empty';

export function NotFoundPage() {
  const t = useText();
  const { base } = useApi();
  return (
    <Empty className="border">
      <EmptyHeader>
        <EmptyTitle>{t.pageNotFound}</EmptyTitle>
        <EmptyDescription>{t.pageNotFoundHint}</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Link to={base || '/'} className={cn(buttonVariants({ variant: 'outline' }))}>
          {t.allResources}
        </Link>
      </EmptyContent>
    </Empty>
  );
}
