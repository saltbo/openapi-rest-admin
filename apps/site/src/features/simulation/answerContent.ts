import type { Operation } from 'openapi-rest-admin';
import { generate, startSeries } from './generate';

const JSON_TYPE = /[/+]json\b/i;
const NOT_DESCRIBED = 'This is simulated data. The document of the API does not describe this answer, so there is nothing to show here.';

export function answerContent({ method, path, response, answersWith }: Operation, { pathname }: URL, name: string): Response {
  const status = Number(response?.status) || 200;
  if (answersWith === 'redirect' || response?.content.format === 'binary') return answerFile(pathname);
  if (!response) return answerText(NOT_DESCRIBED);
  const { mediaType, content, example } = response;
  if (!JSON_TYPE.test(mediaType) && !['object', 'array'].includes(content.type ?? '') && !mediaType.includes('*')) {
    const text = [example, content.example].find((given) => typeof given === 'string');
    return answerText(text ?? `This text is simulated. The API itself answers ${method} ${path} here.`, mediaType, status);
  }
  startSeries(`${method} ${pathname}`);
  const generated = generate(content, { name, owner: name, example, isExample: example !== undefined });
  return generated === undefined ? answerText(NOT_DESCRIBED) : Response.json(generated, { status });
}

const answerText = (text: string, type = 'text/plain', status = 200) => new Response(text, { status, headers: { 'content-type': `${type.split(';')[0]}; charset=utf-8` } });

function answerFile(pathname: string): Response {
  const last = decodeURIComponent(pathname.split('/').filter(Boolean).at(-1)!).replace(/[^\p{L}\p{N}._-]+/gu, '-');
  return new Response(`This file is simulated. The API itself sends its own file here.\n`, {
    headers: { 'content-type': 'text/plain; charset=utf-8', 'content-disposition': `attachment; filename*=UTF-8''${encodeURIComponent(`simulated-${last}.txt`)}` },
  });
}
