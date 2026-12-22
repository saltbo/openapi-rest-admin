import { describe, expect, it } from 'vitest';
import { ConsoleConfigError, readConsoleConfig } from '..';

const service = { id: 'orders', name: 'Orders', openapiDocUrl: '/files/orders.json', server: 'https://orders.example.com' };
const oidc = { issuer: 'https://id.example.com', clientId: 'console' };

function mistakes(config: unknown): Record<string, string> {
  try {
    readConsoleConfig(config);
  } catch (error) {
    if (error instanceof ConsoleConfigError) return Object.fromEntries(error.mistakes.map(({ at, message }) => [at, message]));
    throw error;
  }
  throw new Error('The configuration was accepted');
}

const withService = (change: object, top: object = {}) => ({ ...top, services: [{ ...service, ...change }] });

describe('a configuration', () => {
  it('is read from YAML and from JSON alike', () => {
    const config = { title: 'Acme', oidc, services: [{ ...service, group: 'Shop', auth: 'oidc', forwarded: true }] };
    const yaml = `
title: Acme
oidc:
  issuer: https://id.example.com
  clientId: console
services:
  - id: orders
    name: Orders
    openapiDocUrl: /files/orders.json
    server: https://orders.example.com
    group: Shop
    auth: oidc
    forwarded: true
`;
    expect(readConsoleConfig(yaml)).toEqual(config);
    expect(readConsoleConfig(JSON.stringify(config))).toEqual(config);
    expect(readConsoleConfig(config)).toEqual(config);
  });

  it.each<[string, unknown, string[]]>([
    ['text that is neither JSON nor YAML', '{', ['config#']],
    ['no services', { services: [] }, ['config#/services']],
    ['an unknown setting, such as a key', withService({ apiKey: 'k' }), ['config#/services/0/apiKey']],
    ['a client secret', withService({}, { oidc: { ...oidc, clientSecret: 's' } }), ['config#/oidc/clientSecret']],
    ['a missing server', { services: [{ ...service, server: undefined }] }, ['config#/services/0/server']],
    ['an identifier that does not fit an address', withService({ id: '../x' }), ['config#/services/0/id']],
    ['the same identifier twice', { services: [service, service] }, ['config#/services/1/id']],
    ['a password in an address', withService({ server: 'https://ada:pw@orders.example.com' }), ['config#/services/0/server']],
    ['a server with a query', withService({ server: 'https://orders.example.com?key=1' }), ['config#/services/0/server']],
    ['a server without a scheme', withService({ server: '//orders.example.com' }), ['config#/services/0/server']],
    ['another scheme', withService({ server: 'file:///etc' }), ['config#/services/0/server']],
    ['an adapter that is no address', withService({ adapter: 'orders' }), ['config#/services/0/adapter']],
    ['the shared sign-in without a provider', withService({ auth: 'oidc' }), ['config#/services/0/auth']],
    ['forwarding to the console itself', withService({ server: '/api', forwarded: true }), ['config#/services/0/server']],
    ['mistakes in several places', { services: [{ ...service, server: 'x' }, { ...service, id: 'A' }] }, ['config#/services/0/server', 'config#/services/1/id']],
    ['mistakes of both kinds', { title: '', services: [{ ...service, id: 'A', server: 'https://ada:pw@x.example.com' }, service, service] }, ['config#/title', 'config#/services/0/id', 'config#/services/0/server', 'config#/services/2/id']],
    ['a text that lacks one of the languages', withService({ description: { en: 'Orders' } }), ['config#/services/0/description/zh-CN']],
    ['a text in a language that is not offered', withService({ group: { en: 'Shop', 'zh-CN': '商店', fr: 'Boutique' } }), ['config#/services/0/group/fr']],
    ['an empty text in one language', withService({}, { introduction: { en: 'Hello', 'zh-CN': '' } }), ['config#/introduction/zh-CN']],
    ['an introduction that is no text', withService({}, { introduction: 3 }), ['config#/introduction']],
    ['nothing in it', null, ['config#/']],
  ])('with %s is refused with its place [spec: services/mistaken-configuration-refused]', (_, config, places) => {
    expect(Object.keys(mistakes(config))).toEqual(places);
  });

  it('takes a text of the first page as one text or as one for each language', () => {
    const words = { en: 'Hello', 'zh-CN': '你好' };
    const config = { title: 'Acme', introduction: words, services: [{ ...service, group: words, description: 'Takes orders' }, { ...service, id: 'stock', description: words }] };
    const yaml = `
introduction: |
  Hello

  See [orders](/s/orders).
services:
  - id: orders
    name: Orders
    openapiDocUrl: /files/orders.json
    server: https://orders.example.com
    group:
      en: Shop
      zh-CN: 商店
`;

    expect(readConsoleConfig(config)).toEqual(config);
    expect(readConsoleConfig(yaml)).toMatchObject({ introduction: 'Hello\n\nSee [orders](/s/orders).\n', services: [{ group: { en: 'Shop', 'zh-CN': '商店' } }] });
  });

  it('that is refused does not repeat a password it holds', () => {
    expect(JSON.stringify(mistakes(withService({ server: 'https://ada:pw@orders.example.com' })))).not.toContain('pw@');
  });
});
