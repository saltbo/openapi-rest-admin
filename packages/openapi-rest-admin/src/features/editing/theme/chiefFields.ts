import type { ErrorSchema, RJSFSchema } from '@rjsf/utils';

const MOST_SHOWN = 12;
const LEAST_FIRST = 6;
const TELLING = ['name', 'title', 'subject', 'displayname', 'username', 'login', 'email', 'description', 'body', 'content', 'message', 'status', 'state'];

export function namesFirst(names: string[], { required = [], properties = {} }: RJSFSchema): string[] | null {
  if (names.length <= MOST_SHOWN) return null;
  const isTelling = (name: string) => required.includes(name) || TELLING.includes(name.toLowerCase().replace(/[^a-z]/g, ''));
  const isPlain = (name: string) => {
    const { type } = (properties[name] ?? {}) as RJSFSchema;
    return ![type].flat().some((one) => one === 'object' || one === 'array' || one === undefined);
  };
  const chief = names.filter(isTelling);
  const others = names.filter((name) => !isTelling(name) && isPlain(name));
  return [...chief, ...others.slice(0, Math.max(0, LEAST_FIRST - chief.length))];
}

export const holdsProblem = (errors: ErrorSchema | undefined): boolean =>
  errors !== undefined && ((errors.__errors?.length ?? 0) > 0 || Object.entries(errors).some(([name, inner]) => name !== '__errors' && holdsProblem(inner as ErrorSchema)));
