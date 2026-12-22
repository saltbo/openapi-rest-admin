import { load } from 'js-yaml';
import { describe, expect, it } from 'vitest';
import { consoleConfiguration, embedCode, type Handover, UNKNOWN_SERVER } from '../code';

const awkward = '</script><script>alert("1")</script> <!-- & \u2028 \' ${x} : # - {';
const handover: Handover = {
  id: 'api',
  name: awkward,
  documentUrl: 'https://shop.example.com/openapi.json',
  adapter: { version: 1, resources: { '/orders': { actions: { ship: { title: awkward } } } } },
  server: 'https://shop.example.com',
};

function optionsIn(page: string): Record<string, unknown> {
  const scripts = page.split('<script>').slice(1);
  expect(scripts).toHaveLength(1);
  const [code] = scripts[0].split('</script>');
  let given: Record<string, unknown> = {};
  new Function('OpenAPIRestAdmin', code)({ createAdminInterface: (_: string, options: Record<string, unknown>) => (given = options) });
  return given;
}

describe('text of a document [spec: handover/text-stays-text]', () => {
  it('stays text in the embed code', () => {
    const page = embedCode(handover, 'https://site.example');

    expect(optionsIn(page)).toEqual({ openapiDocUrl: handover.documentUrl, server: handover.server, siteTitle: awkward, adapter: handover.adapter });
    expect(page).toContain('<title>&lt;/script>');
  });

  it('stays text in the configuration of a console', () => {
    const { id, name, documentUrl, adapter, server } = handover;

    expect(load(consoleConfiguration(handover))).toEqual({ title: 'Console', services: [{ id, name, openapiDocUrl: documentUrl, server, adapter }] });
  });

  it('names a place to fill in when the document gives no address of the API', () => {
    const unknown = { ...handover, server: undefined };

    expect(optionsIn(embedCode(unknown, 'https://site.example'))).toMatchObject({ server: UNKNOWN_SERVER });
    expect(consoleConfiguration(unknown)).toContain(`server: ${UNKNOWN_SERVER}`);
  });

  it('leaves an uploaded document to the project', () => {
    const uploaded = { ...handover, documentUrl: undefined, adapter: undefined };

    expect(optionsIn(embedCode(uploaded, 'https://site.example'))).toMatchObject({ openapiDocUrl: '/openapi.json' });
    expect(consoleConfiguration(uploaded)).toContain('openapiDocUrl: /files/openapi.json');
  });
});
