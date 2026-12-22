# OpenAPI REST Admin - Standalone Usage

This document explains how to use OpenAPI REST Admin as a standalone library, similar to how you would use Scalar API Reference.

## Building the Standalone Version

First, build the standalone version of the library:

```bash
pnpm --filter openapi-rest-admin build:standalone
```

This generates the package's files in `packages/openapi-rest-admin/dist/assets/`:
- `openapi-rest-admin.js` - The bundle for a script tag
- `openapi-rest-admin.mjs` - The bundle the package's entry imports
- `openapi-rest-admin.css` - The CSS styles

## Usage

### Method 1: Script Tag (Recommended)

```html
<!DOCTYPE html>
<html>
<head>
    <title>My API Admin</title>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <!-- Load the CSS -->
    <link rel="stylesheet" href="path/to/openapi-rest-admin.css">
</head>
<body>
    <div id="app"></div>

    <!-- Load the JavaScript -->
    <script src="path/to/openapi-rest-admin.js"></script>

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
import 'openapi-rest-admin/dist/assets/openapi-rest-admin.css';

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
| `openapiDocUrl` | `string` | URL to your OpenAPI/Swagger document, in JSON or YAML | `/openapi/apidocs.json` |
| `siteTitle` | `string` | Custom title for the admin interface | `'OpenAPI Admin'` |
| `basename` | `string` | Base path for routing (useful if hosted under a subpath) | `'/'` |
| `oidcIssuer` | `string` | OIDC issuer URL for authentication | - |
| `oidcClientId` | `string` | OIDC client ID | - |
| `oidcRedirectUri` | `string` | OIDC redirect URI | - |
| `oidcResponseType` | `string` | OIDC response type | - |
| `oidcScope` | `string` | OIDC scope | - |
| `oidcAudience` | `string` | OIDC audience | - |
| `fetch` | `typeof fetch` | Carries the requests for the document, the adapter, and the API, in place of the browser's own `fetch`. It gets an address for the first two and a `Request` for the API, and has to respect the request's `redirect` | `window.fetch` |
| `adapter` | `object` or `string` | How the API departs from the conventions, or the address of a file that says so. See [adapters](ADAPTERS.md) | - |
| `hooks` | `object` | [Functions](ADAPTERS.md#changing-requests-and-responses-with-code) that change requests and responses. They cannot take [credentials](ADAPTERS.md#credentials) to another address | - |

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

The button "服务器与凭据" opens a panel where a person chooses one of the servers in the document, fills in its variables, and enters the credentials the document asks for: an API key, a name and password, or an access token. Client certificates are not supported. A request is signed by [code of the page](ADAPTERS.md#changing-requests-and-responses-with-code).

Credentials are kept in memory, so a reload asks for them again, and they are sent only to the address they were entered for. A session signed in through OIDC is sent to the server that was chosen when the person signed in, and a reload resumes it when the identity provider can be asked in a hidden frame. [ADR 0004](adr/0004-credentials-stay-in-memory-and-with-one-origin.md) gives the reasons and the limits.

## Reading a Document Without the Interface

`readApi` reads a document, and an adapter if there is one, into the resources the admin would show. The site uses it to simulate an API:

```javascript
import { readApi } from 'openapi-rest-admin';

const api = await readApi('https://petstore3.swagger.io/api/v3/openapi.json', { adapter: '/adapters/petstore3.json' });
api.resources.map((resource) => resource.id); // ['/pet']
```

It takes the `adapter` and `fetch` options of `createAdminInterface`, and a page with the script tag calls it as `OpenAPIRestAdmin.readApi`. [api.d.ts](../packages/openapi-rest-admin/api.d.ts) describes the result.

## Return Value

The `createAdminInterface` function returns an object with the following methods:

- `unmount()`: Unmounts the React component and cleans up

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

## CDN Usage

You can also host the built files on a CDN and reference them directly:

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/openapi-rest-admin@latest/dist/assets/openapi-rest-admin.css">
<script src="https://cdn.jsdelivr.net/npm/openapi-rest-admin@latest/dist/assets/openapi-rest-admin.js"></script>
```

## Troubleshooting

### CORS Issues

If you encounter CORS issues when loading your OpenAPI document, make sure your API server includes the appropriate CORS headers, or consider using a proxy. The API also has to allow the headers its credentials use, and to expose the `Link` header if it pages by it.

### Container Not Found

If you get an error about the container element not being found, make sure:
1. The DOM element exists before calling `createAdminInterface`
2. The selector is correct (e.g., `#app` for an element with `id="app"`)

### Authentication Redirect

When using OIDC authentication, make sure the `oidcRedirectUri` matches the URL where your admin interface is hosted, with the appropriate callback path.
