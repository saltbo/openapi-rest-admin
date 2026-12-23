import { CircleAlertIcon, HourglassIcon } from 'lucide-react';
import { ApiError, MissingParametersError } from '~/shared/api';
import { type Dictionary, useText } from '~/shared/lib/language';
import { Alert, AlertDescription, AlertTitle } from '~/shared/ui/alert';
import { Button } from '~/shared/ui/button';
import { ConnectionButton } from './ConnectionButton';
import { ParameterForm } from './ParameterForm';

interface RequestErrorProps {
  error: Error;
  onRetry?: () => void;
}

export function RequestError({ error, onRetry }: RequestErrorProps) {
  const t = useText();
  if (error instanceof MissingParametersError) {
    return (
      <section className="flex max-w-xl flex-col gap-4 rounded-2xl bg-background p-4 shadow-sheet">
        <h2 className="text-lg font-semibold">{t.parametersNeeded}</h2>
        <ParameterForm operation={error.operation} preset={error.preset} onGiven={() => onRetry?.()} />
      </section>
    );
  }

  const { status, statusText = '', details = [] } = error instanceof ApiError ? error : {};
  const mayNeedSettings = error instanceof ApiError && (status === undefined || status === 401 || status === 403);
  if (error instanceof ApiError && error.kind === 'still-preparing') {
    return (
      <Alert role="status" className="rounded-xl px-4 py-3.5">
        <HourglassIcon />
        <AlertTitle>{t.stillPreparing}</AlertTitle>
        <AlertDescription className="flex flex-col items-start gap-3">
          <p>{messageOf(error, t)}</p>
          {onRetry && (
            <Button variant="outline" className="text-foreground" onClick={onRetry}>
              {t.retry}
            </Button>
          )}
        </AlertDescription>
      </Alert>
    );
  }
  return (
    <Alert variant="destructive" className="rounded-xl px-4 py-3.5 *:data-[slot=alert-description]:text-foreground">
      <CircleAlertIcon />
      <AlertTitle>{status === undefined ? t.requestIncomplete : `${status} ${statusText}`.trim()}</AlertTitle>
      <AlertDescription className="flex flex-col items-start gap-3 wrap-anywhere">
        <p>{messageOf(error, t)}</p>
        {details.length > 0 && (
          <ul className="list-disc pl-5">
            {details.map(({ at, message }, index) => (
              <li key={index}>{at ? `${at}: ${message}` : message}</li>
            ))}
          </ul>
        )}
        {(mayNeedSettings || onRetry) && (
          <div className="flex flex-wrap gap-2 text-foreground">
            {mayNeedSettings && <ConnectionButton />}
            {onRetry && (
              <Button variant="outline" onClick={onRetry}>
                {t.retry}
              </Button>
            )}
          </div>
        )}
      </AlertDescription>
    </Alert>
  );
}

export function messageOf(error: Error, t: Dictionary): string {
  return error instanceof ApiError && error.kind ? t.errors[error.kind](error.about) : error.message;
}
