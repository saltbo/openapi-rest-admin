import { type IncomingMessage, request as sendHttp } from 'node:http';
import { request as sendHttps } from 'node:https';
import { Readable } from 'node:stream';
import type { ReadableStream } from 'node:stream/web';

export interface Outgoing {
  method: string;
  headers: Headers;
  body: Request['body'];
  signal: AbortSignal;
}

export interface Answer {
  status: number;
  statusText: string;
  headers: Headers;
  body: Request['body'];
  discard: () => void;
}

export type Exchange = (target: URL, outgoing: Outgoing) => Promise<Answer>;

export const exchange: Exchange = async (target, { method, headers, body, signal }) => {
  const send = target.protocol === 'https:' ? sendHttps : sendHttp;
  const incoming = await new Promise<IncomingMessage>((resolve, reject) => {
    const request = send(target, { method, headers: Object.fromEntries(headers), signal }, resolve);
    request.on('error', reject);
    request.on('upgrade', (_, socket) => {
      socket.destroy();
      reject(new Error('The service changed the protocol.'));
    });
    if (!body) return request.end();
    const content = Readable.fromWeb(body as ReadableStream);
    content.on('error', (error) => request.destroy(error));
    content.pipe(request);
  });
  return {
    status: incoming.statusCode!,
    statusText: incoming.statusMessage ?? '',
    headers: headersOf(incoming),
    body: Readable.toWeb(incoming) as Request['body'],
    discard: () => incoming.destroy(),
  };
};

function headersOf({ rawHeaders }: IncomingMessage): Headers {
  const headers = new Headers();
  for (let index = 0; index < rawHeaders.length; index += 2) headers.append(rawHeaders[index], rawHeaders[index + 1]);
  return headers;
}
