import pluralize from 'pluralize';
import { titleOf } from '~/shared/lib/names';
import { type Address, isSameNoun, joined, nounOf, parseAddress, wordsOf as wordsIn } from './addresses';
import type { ApiOperation, ApiParameter, Resource, ResourceAction } from './types';

const READING = /^(?:gets?|retrieves?|reads?|fetch(?:es)?|shows?|returns?|views?|lists?|finds?|describes?)\s+/i;
const ARTICLE = /^(?:(?:a|an|the|your|all|current)\s+)+/i;
const WHOSE = /\s+(?:for|in|from|on|of|by|associated with)\s+(?:a|an|the|your|this|that|given|specific|specified|id|uuid|name)\b[^,]*$/i;
const VERSION = /^v?\d+(?:\.\d+)*(?:(?:alpha|beta)\d*)?$/i;
const OBJECT = /\s+(?:(?:for|in|from|on|of|to|by|using|with)\s+)?(?:a|an|the|your|this|that|given|specific|specified)\s+(?:(?:given|specific|specified|existing|single)\s+)?(\S+(?:\s+\S+)?)$/i;
const SAYS_NOTHING_ALONE = /^(?:create|add|delete|remove|update|change|replace|set|get|list|edit)$/i;
const SAY_NOTHING = ['all', 'list', 'query', 'raw', 'search', 'sql'];
const FIRST_SENTENCE = /\n|\.\s/;
const VERBS: Record<string, string> = { DELETE: 'Delete', PUT: 'Set', PATCH: 'Change' };
const MOST_LETTERS_OF_ACTION = 80;
const MOST_WORDS = 7;
const MOST_LETTERS = 60;

interface Wording {
  parameter?: ApiParameter;
  isWord: (word: string) => boolean;
  spelled: Map<string, string>;
}

export function titleOfList(name: string, address: Address, read: ApiOperation, { parameter, isWord, spelled }: Wording): string {
  if (saysNothing(name)) return titleOfObject(address, read);
  const spelling = spelled.get(name);
  if (spelling) return spelling;
  const noun = nounOf(name).join(' ');
  const isNamedAsOne = parameter !== undefined && noun === wordsIn(name).join(' ') && joined(parameter.name) !== joined(name) && joined(parameter.name).startsWith(joined(name));
  return titleOf(isNamedAsOne && isWord(pluralize(noun.split(' ').at(-1)!)) ? pluralize(name) : name);
}

export const titleOfContent = (address: Address, read: ApiOperation): string => (read.answersWith === 'nothing' && read.summary ? titleOfAction(read, address) : titleOfObject(address, read));

export const saysNothing = (name: string): boolean => SAY_NOTHING.includes(name.toLowerCase());

export function titleOfObject(address: Address, read: ApiOperation): string {
  const words = wordsOf(address);
  const said = titleFromSummary(read.summary);
  if (!said) return titleOf(words.join(' ')) || address.segments.join('/');
  return said.includes(' ') || words.length < 2 || words[0].toLowerCase() === said.toLowerCase() ? said : titleOf(`${words[0]} ${said.toLowerCase()}`);
}

export function titleOfAction({ method, summary, description = '' }: ApiOperation, address: Address, resource?: Resource, name = [VERBS[method], ...wordsOf(address)].filter(Boolean).join(' ')): string {
  const [said] = [summary, description].map((text = '') => plainText(text.split(FIRST_SENTENCE)[0])).filter((text) => text && text.length <= MOST_LETTERS_OF_ACTION);
  if (!said) return titleOf(name);
  const [whole, object = ''] = OBJECT.exec(said) ?? [];
  const isItsPlace = whole !== undefined && resource !== undefined && !address.segments.at(-1)!.includes(object) && isSameNoun(nounOf(object), nounOf(resource.name));
  const rest = isItsPlace ? said.slice(0, -whole.length) : said;
  return capitalized(SAYS_NOTHING_ALONE.test(rest) ? said : rest);
}

export function tellApart(actions: ResourceAction[]): void {
  for (const same of Map.groupBy(actions, ({ title, onRecord }) => JSON.stringify([title, onRecord])).values()) {
    if (same.length === 1) continue;
    const words = same.map(({ operation }) => parseAddress(operation.path)).map(({ segments, parameters }) => segments.filter((_, index) => parameters[index] === null));
    const own = words.map((all) => all.filter((word) => !words.every((others) => others.includes(word))));
    const isSameAddress = own.every((left) => left.length === 0);
    same.forEach((action, index) => {
      const difference = isSameAddress ? (VERBS[action.operation.method] ?? 'Send') : titleOf(own[index].join(' ') || (words[index].at(-1) ?? action.operation.path));
      action.title += ` (${difference.toLowerCase()})`;
    });
  }
}

export function spellingsOf(schemaNames: string[]): Map<string, string> {
  return new Map(
    schemaNames.flatMap((schemaName) => {
      const words = schemaName.split('.').at(-1)!.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/([A-Z])([A-Z][a-z]{2,})/g, '$1 $2').split(' ');
      if (words.length < 2 || words.some((word) => !/^[A-Z][A-Za-z0-9]*$/.test(word))) return [];
      const last = words.at(-1)!;
      const spoken = [...words.slice(0, -1), isAcronym(last) ? `${last}s` : pluralize(last)].map((word) => (isAcronym(word.replace(/s$/, '')) ? word : word.toLowerCase()));
      return [[spoken.join('').toLowerCase(), capitalized(spoken.join(' '))] as const];
    }),
  );
}

const isAcronym = (word: string) => /^[A-Z]{2,}$/.test(word);

const plainText = (text: string) => text.replace(/<[^>]*>/g, '').replace(/[.\s]+$/, '').trim();

const capitalized = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export function nameOfPlace({ segments, parameters }: Address): string | undefined {
  return segments.findLast((_, index) => parameters[index] === null);
}

function titleFromSummary(summary = ''): string | undefined {
  const plain = plainText(summary);
  const what = plain.replace(READING, '').replace(ARTICLE, '').replace(/\s+(?:details|information)$/i, '');
  const title = what.replace(WHOSE, '');
  if (!title || title.length > MOST_LETTERS || title.split(/\s+/).length > MOST_WORDS || /[.;:]\s/.test(title)) return undefined;
  return capitalized(title);
}

function wordsOf({ segments, parameters }: Address): string[] {
  const end = parameters.findLastIndex((parameter) => parameter === null) + 1;
  const start = parameters.slice(0, end).findLastIndex((parameter) => parameter !== null) + 1;
  const words = segments.slice(start, end).filter((word) => !word.includes('{'));
  const own = words.filter((word, index) => !VERSION.test(word) && word.toLowerCase() !== words[index - 1]?.toLowerCase());
  if (own.length === 0) return words.slice(-1);
  return VERSION.test(words.at(-1)!) ? [own.at(-1)!, words.at(-1)!] : own.slice(-2);
}
