export const HUES = ['rust', 'ochre', 'green', 'pine', 'lagoon', 'azure', 'blue', 'violet', 'plum', 'orchid'] as const;
export type Hue = (typeof HUES)[number];

export interface Identity {
  hue: Hue;
  shape: number;
}

export const SHAPES = 5;

const START = 12296;
const HAN = /\p{Script=Han}/u;

export function identityOf(id: string): Identity {
  const number = spread(id);
  return { hue: HUES[number % HUES.length], shape: Math.floor(number / HUES.length) % SHAPES };
}

export function spread(text: string): number {
  let hash = START;
  for (const letter of text) hash = Math.imul(hash ^ letter.codePointAt(0)!, 16777619);
  hash = Math.imul(hash ^ (hash >>> 15), 2246822507);
  return (hash ^ (hash >>> 13)) >>> 0;
}

export function lettersOf(name: string): string {
  const words = name
    .replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2')
    .replace(/(\p{L})(\p{N})/gu, '$1 $2')
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
  const [first = '?', second] = words;
  if (HAN.test(first)) return [...first][0];
  if (second && !HAN.test(second)) return ([...first][0] + [...second][0]).toUpperCase();
  const [one, two = ''] = [...first];
  return one.toUpperCase() + two;
}
