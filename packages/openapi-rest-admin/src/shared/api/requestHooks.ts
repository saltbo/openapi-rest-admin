import type { HookedOperation, RequestHooks } from '../../../adapter.d.ts';
import type { ApiOperation } from './openapi';

export async function sendWithHooks(
  send: (request: Request) => Promise<Response>,
  request: Request,
  { method, path, operationId }: ApiOperation,
  { beforeRequest, afterResponse }: RequestHooks,
): Promise<Response> {
  const operation: HookedOperation = { method, path, operationId };
  const changedRequest = beforeRequest ? await beforeRequest(request, operation) : request;
  if (!(changedRequest instanceof Request)) throw new TypeError('hooks.beforeRequest must return a Request');
  const response = await send(changedRequest);
  const changedResponse = afterResponse ? await afterResponse(response, operation) : response;
  if (!(changedResponse instanceof Response)) throw new TypeError('hooks.afterResponse must return a Response');
  return changedResponse;
}
