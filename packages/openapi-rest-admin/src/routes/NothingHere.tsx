import { cn } from 'cn';
import { Link } from 'react-router';
import { buttonVariants } from '~/shared/ui/button';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from '~/shared/ui/empty';

interface NothingHereProps {
  title: string;
  hint: string;
  way: { to: string; text: string };
}

export function NothingHere({ title, hint, way }: NothingHereProps) {
  return (
    <Empty className="flex-none rounded-2xl bg-background py-12 shadow-sheet">
      <EmptyHeader>
        <EmptyTitle className="text-lg font-semibold wrap-anywhere">{title}</EmptyTitle>
        <EmptyDescription>{hint}</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Link to={way.to} className={cn(buttonVariants({ variant: 'outline' }))}>
          {way.text}
        </Link>
      </EmptyContent>
    </Empty>
  );
}
