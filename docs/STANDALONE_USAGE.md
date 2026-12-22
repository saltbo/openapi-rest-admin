# OpenAPI REST Admin - Standalone Usage

This document explains how to use OpenAPI REST Admin as a standalone library, similar to how you would use Scalar API Reference.

## Usage

### Method 1: Script Tag (Recommended)

```html
<!DOCTYPE html>
<html>
<head>
    <title>My API Admin</title>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
</head>
<body style="margin: 0">
    <div id="app"></div>

    <!-- Load the JavaScript -->
    <script src="https://cdn.jsdelivr.net/npm/openapi-rest-admin/dist/assets/openapi-rest-admin.js"></script>

    <!-- Initialize the admin interface -->
    <script>
        OpenAPIRestAdmin.createAdminInterface('#app', {
            // The URL of your OpenAPI/Swagger document
            openapiDocUrl: 'https://api.example.com/openapi.json',
            
            // Optional: Custom site title
            siteTitle: 'My API Admin',
            
            // Optional: Base path for routing
            basename: '/admin',
            
            // Optional: OIDC configuration
            oidcIssuer: 'https://auth.example.com',
            oidcClientId: 'your-client-id',
            oidcRedirectUri: 'https://yourdomain.com/admin/auth/callback'
        });
    </script>
</body>
</html>
```

### Method 2: ES Modules

If you're using a bundler, you can import the library as an ES module:

```javascript
import { createAdminInterface } from 'openapi-rest-admin';

const adminInterface = createAdminInterface('#app', {
    openapiDocUrl: 'https://api.example.com/openapi.json',
    siteTitle: 'My API Admin'
});

// Later, if you need to unmount:
// adminInterface.unmount();
```

## Configuration Options

The `createAdminInterface` function accepts the following configuration options:

| Option | Type | Description | Default |
|--------|------|-------------|---------|
| `openapiDocUrl` | `string` | URL to your OpenAPI/Swagger document, in JSON or YAML | required |
| `siteTitle` | `string` | The name at the top of the admin and in the title of the page | The title of the document, and the page keeps its own title |
| `server` | `string` | The address of the API, in place of the servers in the document. Requests go to addresses under it and to no other, whatever the document or an operation says. A path such as `/api` is read against the page | The servers of the document |
| `basename` | `string` | Base path for routing (useful if hosted under a subpath) | `'/'` |
| `oidcIssuer` | `string` | OIDC issuer URL for authentication | - |
| `oidcClientId` | `string` | OIDC client ID | - |
| `oidcRedirectUri` | `string` | OIDC redirect URI | - |
| `oidcResponseType` | `string` | OIDC response type | - |
| `oidcScope` | `string` | OIDC scope | - |
| `oidcAudience` | `string` | OIDC audience | - |
| `fetch` | `typeof fetch` | Carries the requests for the document, the adapter, and the API, in place of the browser's own `fetch`. It gets an address for the first two and a `Request` for the API, and has to respect the request's `redirect` | `window.fetch` |
| `adapter` | `object` or `string` | How the API departs from the conventions, or the address of a file that says so. See [adapters](ADAPTERS.md) | - |
| `hooks` | `object` | [Functions](ADAPTERS.md#changing-requests-and-responses-with-code) that change requests and responses. They cannot take [credentials](ADAPTERS.md#credentials-in-hooks) to another address | - |
| `asksForCredentials` | `boolean` | `false` when the requests need no credentials from the person, because the page adds them or answers the requests itself. The admin then asks for none | `true` |

## Examples

### Basic Usage

```html
<script>
OpenAPIRestAdmin.createAdminInterface('#app', {
    openapiDocUrl: 'https://petstore3.swagger.io/api/v3/openapi.json'
});
</script>
```

### With Authentication

```html
<script>
OpenAPIRestAdmin.createAdminInterface('#app', {
    openapiDocUrl: 'https://api.example.com/openapi.json',
    siteTitle: 'Internal API Admin',
    oidcIssuer: 'https://auth0.example.com',
    oidcClientId: 'your-auth0-client-id',
    oidcRedirectUri: window.location.origin + '/auth/callback'
});
</script>
```

### With Custom Base Path

```html
<script>
OpenAPIRestAdmin.createAdminInterface('#app', {
    openapiDocUrl: '/api/openapi.json',
    basename: '/admin',
    siteTitle: 'API Management Console'
});
</script>
```

## Servers and Credentials

The button "Server and credentials" opens a panel where a person chooses one of the servers in the document, fills in its variables, and enters the credentials the document asks for: an API key, a name and password, or an access token. Client certificates are not supported. A request is signed by [code of the page](ADAPTERS.md#changing-requests-and-responses-with-code).

Credentials are kept in memory, so a reload asks for them again, and they are sent only to the address they were entered for. A session signed in through OIDC is sent to the server that was chosen when the person signed in, and a reload resumes it when the identity provider can be asked in a hidden frame. [ADR 0004](adr/0004-credentials-stay-in-memory-and-with-one-origin.md) gives the reasons and the limits.

## Reading a Document Without the Interface

`readApi` reads a document, and an adapter if there is one, into the resources the admin would show. The site uses it to simulate an API:

```javascript
import { readApi } from 'openapi-rest-admin';

const api = await readApi('https://petstore3.swagger.io/api/v3/openapi.json', { adapter: '/adapters/petstore3.json' });
api.resources.map((resource) => resource.id); // ['/pet']
```

It takes the `adapter` and `fetch` options of `createAdminInterface`, and a page with the script tag calls it as `OpenAPIRestAdmin.readApi`. It also runs outside a browser, such as in Node, when the address of the document is complete. The result has the `resources`, with their `actions`, and the `unassigned` operations with the reason for each. [api.d.ts](../packages/openapi-rest-admin/api.d.ts) describes it.

## Return Value

The `createAdminInterface` function returns an object with the following methods:

- `unmount()`: Removes the admin from the page

```javascript
const adminInterface = OpenAPIRestAdmin.createAdminInterface('#app', config);

// Later, to clean up:
adminInterface.unmount();
```

## TypeScript Support

If you're using TypeScript, you can import the types:

```typescript
import type { RuntimeConfig } from 'openapi-rest-admin';

const config: RuntimeConfig = {
    openapiDocUrl: 'https://api.example.com/openapi.json',
    siteTitle: 'My API Admin'
};

OpenAPIRestAdmin.createAdminInterface('#app', config);
```

## Styles

The styles are part of the script. The admin lives in a [shadow root](adr/0006-the-interface-lives-in-a-shadow-root.md), so it leaves the page's styles alone and the page's styles do not reach it. It is as wide as the element it is in and at least as high as the window. When it is the whole page, remove the `margin` of `body`.

A page with a header of its own sets `--admin-height` on the element, or above it, to the height that is left, so that the admin does not reach below the window. Without it the height is `100dvh`:

```html
<div id="app" style="--admin-height: calc(100dvh - 3.5rem)"></div>
```

## Language and Theme

The admin is in English or Simplified Chinese, whichever the browser prefers, and follows the system's light or dark theme. A person can choose both in the header, and the choice is kept in `localStorage`. Text that comes from the API is shown as it is, except that descriptions in the document are formatted from Markdown and the formatting of web pages, and nothing in them runs or loads.

A page that wants to match the admin calls `watchPreferences`. The listener gets the language and the theme that are shown, now and at each change, also when it was made in another admin of the page or by the system's theme. It returns a function that stops it:

```javascript
const stop = OpenAPIRestAdmin.watchPreferences(({ language, theme }) => {
  document.documentElement.lang = language;
  document.documentElement.dataset.theme = theme;
});
```

## Troubleshooting

### CORS Issues

If you encounter CORS issues when loading your OpenAPI document, make sure your API server includes the appropriate CORS headers, or let the server of a [console](CONSOLE.md#forwarding) carry the requests. The API also has to allow the headers its credentials use, and to expose the `Link` header if it pages by it.

### Container Not Found

If you get an error about the container element not being found, make sure:
1. The DOM element exists before calling `createAdminInterface`
2. The selector is correct (e.g., `#app` for an element with `id="app"`)

### Authentication Redirect

When using OIDC authentication, make sure the `oidcRedirectUri` matches the URL where your admin interface is hosted, with the appropriate callback path.
