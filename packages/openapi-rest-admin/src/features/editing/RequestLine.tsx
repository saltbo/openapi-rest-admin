import { prepareRequest, type OperationRole, type ResourceAction, useApi } from '~/shared/api';
import { useText } from '~/shared/lib/language';
import type { Change, Target } from './useChange';

interface RequestLineProps extends Target {
  use: OperationRole | ResourceAction;
  change?: Change;
}

export function RequestLine({ resource, page, record, use, change = {} }: RequestLineProps) {
  const t = useText();
  const { client } = useApi();
  const { operation, options } = prepareRequest(resource, use, page, resource?.identifier.recognized ? record : undefined);
  const address = client.addressOf(operation, { ...options, path: { ...options.path, ...change.path }, query: change.query });
  return (
    <p className="text-left text-xs wrap-anywhere text-muted-foreground [form_&]:pt-4">
      {t.requestSent}{' '}
      <code dir="ltr" className="font-mono">
        {operation.method} {address}
      </code>
    </p>
  );
}
