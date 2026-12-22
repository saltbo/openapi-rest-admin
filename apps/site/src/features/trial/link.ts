import { broken, checkTrial, type Trial, TrialProblem } from './trial';

const LONGEST_LINK = 32_000;
const LARGEST_CONTENT = 20_000_000;
export const TRIAL_HOME = '/own/s/api';

export async function linkTo(trial: Trial, page: string): Promise<string> {
  const packed = await pack(JSON.stringify({ v: 1, ...trial, page }));
  if (packed.length > LONGEST_LINK) throw new TrialProblem('link', (t) => t.tooLarge);
  return `${location.origin}/try#${packed}`;
}

export async function readLink(hash: string): Promise<{ trial: Trial; page: string }> {
  let content: unknown;
  try {
    content = JSON.parse(await unpack(hash.replace(/^#/, '')));
  } catch {
    throw broken();
  }
  const { page } = content as { page?: unknown };
  return { trial: checkTrial(content), page: pageWithin(page) };
}

function pageWithin(page: unknown): string {
  if (typeof page !== 'string' || !page.startsWith('/')) return TRIAL_HOME;
  const { pathname, search, origin } = new URL(TRIAL_HOME + page, location.origin);
  return origin === location.origin && pathname.startsWith(`${TRIAL_HOME}/`) ? pathname + search : TRIAL_HOME;
}

async function pack(text: string): Promise<string> {
  const packed = new Blob([text]).stream().pipeThrough(new CompressionStream('deflate-raw'));
  const bytes = new Uint8Array(await new Response(packed).arrayBuffer());
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

async function unpack(packed: string): Promise<string> {
  const bytes = Uint8Array.from(atob(packed.replaceAll('-', '+').replaceAll('_', '/')), (character) => character.charCodeAt(0));
  const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let text = '';
  for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
    text += decoder.decode(chunk.value, { stream: true });
    if (text.length > LARGEST_CONTENT) throw broken();
  }
  return text + decoder.decode();
}
