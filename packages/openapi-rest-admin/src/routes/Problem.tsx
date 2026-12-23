import type { ReactNode } from 'react';
import { useText } from '~/shared/lib/language';
import { Alert, AlertDescription, AlertTitle } from '~/shared/ui/alert';
import { Button } from '~/shared/ui/button';

interface ProblemProps {
  title: string;
  message: string;
  onRetry?: () => void;
  children?: ReactNode;
}

export function Problem({ title, message, onRetry, children }: ProblemProps) {
  const t = useText();
  return (
    <div className="flex w-full max-w-2xl flex-col items-start gap-4">
      <Alert variant="destructive" className="rounded-xl px-4 py-3.5 *:data-[slot=alert-description]:text-foreground">
        <AlertTitle>{title}</AlertTitle>
        <AlertDescription className="whitespace-pre-wrap wrap-anywhere">{message}</AlertDescription>
      </Alert>
      <div className="flex gap-2">
        {onRetry && (
          <Button variant="outline" onClick={onRetry}>
            {t.retry}
          </Button>
        )}
        {children}
      </div>
    </div>
  );
}
