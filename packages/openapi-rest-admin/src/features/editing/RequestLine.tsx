import { prepareRequest, type OperationRole, type ResourceAction, useApi } from '~/shared/api';
import { useText } from '~/shared/lib/language';
import { namesSecret } from '~/shared/lib/secrets';
import type { Change, Target } from './useChange';

interface RequestLineProps extends Target {
  use: OperationRole | ResourceAction;
  change?: Change;
}

const hideSecrets = (values: Record<string, unknown> = {}) => Object.fromEntries(Object.entries(values).map(([name, value]) => [name, namesSecret(name) ? '***' : value]));

export function RequestLine({ resource, page, record, use, change = {} }: RequestLineProps) {
  const t = useText();
  const { client } = useApi();
  const { operation, options } = prepareRequest(resource, use, page, resource?.identifier.recognized ? record : undefined);
  const address = client.addressOf(operation, { ...options, path: { ...options.path, ...change.path }, query: hideSecrets(change.query) });
  return (
    <p className="text-left text-xs wrap-anywhere text-muted-foreground">
      {t.requestSent}{' '}
      <code dir="ltr" className="font-mono">
        {operation.method} {address}
      </code>
    </p>
  );
}
