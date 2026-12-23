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
    <Empty className="py-16">
      <EmptyHeader>
        <EmptyTitle className="text-base font-semibold wrap-anywhere">{title}</EmptyTitle>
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
