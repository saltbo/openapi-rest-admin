import type { Page } from '@playwright/test';

export async function embedAdmin(page: Page, options: object) {
  const body = `<!DOCTYPE html>
<html>
  <head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /></head>
  <body style="margin: 0">
    <div id="admin"></div>
    <script src="/openapi-rest-admin.js"></script>
    <script>OpenAPIRestAdmin.createAdminInterface('#admin', ${JSON.stringify(options)});</script>
  </body>
</html>`;
  await page.route('/**', (route) => (route.request().isNavigationRequest() ? route.fulfill({ contentType: 'text/html', body }) : route.fallback()));
}
