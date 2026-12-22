import Ajv, { type ErrorObject } from 'ajv';
import type { ConsoleConfig, ConsoleService } from '../../../console.d.ts';
import consoleSchema from '../../../console.schema.json';
import { describeErrors, type DocumentProblem as Mistake, isWithin, parseText } from '~/shared/api';

export class ConsoleConfigError extends Error {
  constructor(readonly mistakes: Mistake[]) {
    super(mistakes.map(({ at, message }) => `${at}: ${message}`).join('\n'));
    this.name = 'ConsoleConfigError';
  }
}

const ANYWHERE = 'https://console.invalid';

const validate = new Ajv({ allErrors: true, allowUnionTypes: true }).compile<ConsoleConfig>(consoleSchema);

export function readConsoleConfig(source: unknown): ConsoleConfig {
  const config = typeof source === 'string' ? parse(source) : source;
  if (!validate(config)) throw new ConsoleConfigError(describeErrors(validate.errors!, 'config#/', explainPattern));
  const mistakes = [...mistakesOfSignIn(config), ...config.services.flatMap((service, index) => mistakesOf(service, index, config))];
  if (mistakes.length > 0) throw new ConsoleConfigError(mistakes);
  return config;
}

export function isServiceAddress({ server }: ConsoleService, address: string): boolean {
  return isWithin(address, server);
}

const explainPattern = ({ instancePath }: ErrorObject) =>
  instancePath.endsWith('/id')
    ? 'This must be made of lowercase letters, digits, and single hyphens.'
    : 'This must be a complete address, such as "https://api.example.com".';

function parse(text: string): unknown {
  try {
    return parseText(text);
  } catch (error) {
    throw new ConsoleConfigError([{ at: 'config#', message: `This is not readable as JSON or YAML. ${(error as Error).message}` }]);
  }
}

function mistakesOfSignIn({ oidc }: ConsoleConfig): Mistake[] {
  if (!oidc) return [];
  return [
    ...mistakesOfAddress(oidc.issuer, 'config#/oidc/issuer'),
    ...(oidc.origins ?? []).flatMap((origin, index) => mistakesOfAddress(origin, `config#/oidc/origins/${index}`)),
  ];
}

function mistakesOf(service: ConsoleService, index: number, { oidc, services }: ConsoleConfig): Mistake[] {
  const { id, openapiDocUrl, server, adapter, auth, forwarded } = service;
  const at = `config#/services/${index}`;
  const mistakes = [
    ...mistakesOfAddress(openapiDocUrl, `${at}/openapiDocUrl`, true),
    ...mistakesOfAddress(server, `${at}/server`),
    ...(typeof adapter === 'string' ? mistakesOfAddress(adapter, `${at}/adapter`, true) : []),
  ];
  if (services.findIndex((other) => other.id === id) < index) mistakes.push({ at: `${at}/id`, message: `Another service is already called "${id}".` });
  if (auth === 'oidc' && !oidc) mistakes.push({ at: `${at}/auth`, message: 'This uses the shared sign-in, and "oidc" is missing at the top.' });
  if (forwarded && server.startsWith('/')) {
    mistakes.push({ at: `${at}/server`, message: 'A forwarded service needs a complete address, such as "https://api.example.com".' });
  }
  return mistakes;
}

function mistakesOfAddress(address: string, at: string, mayHaveQuery = false): Mistake[] {
  if (!URL.canParse(address, ANYWHERE)) return [{ at, message: 'This is not a valid address.' }];
  const { username, password, search, hash } = new URL(address, ANYWHERE);
  if (username || password) return [{ at, message: 'This address holds a name or a password, which every visitor could read.' }];
  if (hash || (search && !mayHaveQuery)) return [{ at, message: 'This address must end with its path.' }];
  return [];
}
