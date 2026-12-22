import { titleOf } from '~/shared/lib/names';
import type { Address } from './addresses';
import type { ApiOperation } from './types';

const READING = /^(?:gets?|retrieves?|reads?|fetch(?:es)?|shows?|returns?|views?|lists?|finds?|describes?)\s+/i;
const ARTICLE = /^(?:(?:a|an|the|your|all|current)\s+)+/i;
const WHOSE = /\s+(?:for|in|from|on|of|by|associated with)\s+(?:a|an|the|your|this|that|given|specific|specified|id|uuid|name)\b[^,]*$/i;
const VERSION = /^v?\d+(?:\.\d+)*(?:(?:alpha|beta)\d*)?$/i;
const MOST_WORDS = 7;
const MOST_LETTERS = 60;

export function titleOfObject(address: Address, read: ApiOperation): string {
  const words = wordsOf(address);
  const said = titleFromSummary(read.summary);
  if (!said) return titleOf(words.join(' ')) || address.segments.join('/');
  return said.includes(' ') || words.length < 2 || words[0].toLowerCase() === said.toLowerCase() ? said : titleOf(`${words[0]} ${said.toLowerCase()}`);
}

export function nameOfPlace({ segments, parameters }: Address): string | undefined {
  return segments.findLast((_, index) => parameters[index] === null);
}

function titleFromSummary(summary = ''): string | undefined {
  const plain = summary.replace(/<[^>]*>/g, '').replace(/[.\s]+$/, '').trim();
  const what = plain.replace(READING, '').replace(ARTICLE, '').replace(/\s+(?:details|information)$/i, '');
  const title = what.replace(WHOSE, '');
  if (!title || title.length > MOST_LETTERS || title.split(/\s+/).length > MOST_WORDS || /[.;:]\s/.test(title)) return undefined;
  return title.charAt(0).toUpperCase() + title.slice(1);
}

function wordsOf({ segments, parameters }: Address): string[] {
  const end = parameters.findLastIndex((parameter) => parameter === null) + 1;
  const start = parameters.slice(0, end).findLastIndex((parameter) => parameter !== null) + 1;
  const words = segments.slice(start, end).filter((word) => !word.includes('{'));
  const own = words.filter((word, index) => !VERSION.test(word) && word.toLowerCase() !== words[index - 1]?.toLowerCase());
  if (own.length === 0) return words.slice(-1);
  return VERSION.test(words.at(-1)!) ? [own.at(-1)!, words.at(-1)!] : own.slice(-2);
}
