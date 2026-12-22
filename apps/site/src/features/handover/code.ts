import { dump } from 'js-yaml';
import type { Adapter } from 'openapi-rest-admin';

export interface Handover {
  id: string;
  name: string;
  documentUrl?: string;
  adapter?: Adapter;
  server?: string;
}

export const UNKNOWN_SERVER = 'https://api.example.com';
export const DOCUMENT_FILE = 'openapi.json';
export const ADMIN_SCRIPT = '/openapi-rest-admin.js';

const IMAGE = 'openapi-rest-admin-console';
const REPOSITORY = 'https://github.com/saltbo/openapi-rest-admin.git';

const inScript = (value: unknown) => JSON.stringify(value, null, 2).replaceAll('<', '\\u003c').replaceAll('\u2028', '\\u2028').replaceAll('\u2029', '\\u2029');
const inHtml = (text: string) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;');
const indent = (text: string, by: string) => text.replaceAll('\n', `\n${by}`);

export function embedCode({ name, documentUrl, adapter, server = UNKNOWN_SERVER }: Handover, origin: string): string {
  const options = { openapiDocUrl: documentUrl ?? `/${DOCUMENT_FILE}`, server, siteTitle: name, ...(adapter && { adapter }) };
  return `<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${inHtml(name)}</title>
  </head>
  <body style="margin: 0">
    <div id="app"></div>
    <script src="${origin}${ADMIN_SCRIPT}"></script>
    <script>
      OpenAPIRestAdmin.createAdminInterface('#app', ${indent(inScript(options), '      ')});
    </script>
  </body>
</html>
`;
}

export function consoleConfiguration({ id, name, documentUrl, adapter, server = UNKNOWN_SERVER }: Handover): string {
  return dump({ title: 'Console', services: [{ id, name, openapiDocUrl: documentUrl ?? `/files/${DOCUMENT_FILE}`, server, ...(adapter && { adapter }) }] }, { lineWidth: 160, noRefs: true });
}

export const consoleCommands = `docker build -t ${IMAGE} ${REPOSITORY}
docker run --rm -p 8080:8080 -v "$PWD:/config:ro" ${IMAGE}
`;
