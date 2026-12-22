import type { ApiServer } from './types';

type Raw = Record<string, any>;

const VARIABLE = /\{([^{}]+)\}/g;

export function readServers(declared: Raw[] = [], documentUrl: string | null): ApiServer[] {
  return declared.map(({ url, description, variables = {} }) => ({
    url: documentUrl ? resolveTemplate(String(url), documentUrl) : String(url),
    description,
    variables: Object.fromEntries(
      [...String(url).matchAll(VARIABLE)].map(([, name]) => {
        const variable: Raw = variables[name] ?? {};
        return [name, { default: variable.default?.toString(), enum: variable.enum?.map(String), description: variable.description }];
      }),
    ),
  }));
}

export function fillServer(server: ApiServer, values: Record<string, string> = {}): string {
  const filled = server.url.replace(VARIABLE, (template, name) => values[name] ?? server.variables[name]?.default ?? template);
  return URL.canParse(filled) ? new URL(filled).href.replace(/\/$/, '') : filled;
}

function resolveTemplate(template: string, documentUrl: string): string {
  if (/^([a-z][a-z0-9+.-]*:|\{)/i.test(template)) return template;
  if (template.startsWith('//')) return new URL(documentUrl).protocol + template;
  if (template.startsWith('/')) return new URL(documentUrl).origin + template;
  return new URL('.', documentUrl).href + template.replace(/^\.\//, '');
}
