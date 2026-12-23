# Embedding the Admin

The admin runs in one element of a page. The [README](../README.md#embed-it-in-your-service) shows how to add it with a script tag, from npm, and from a Go service. This page covers its options, what the page and the API have to allow, and the other functions of the package.

## Addresses

The admin keeps the open resource, record, and form in the address of the page. So that a reload or a shared link leads back there, the server answers every address under `basename` with the page of the admin. A static file server does not do that by itself.

## Options

`createAdminInterface(selector, options)` shows the admin inside the first element that the selector finds, and returns an object whose `unmount()` removes it.

| Option | Meaning |
| --- | --- |
| `openapiDocUrl` | The address of the OpenAPI document, in JSON or YAML. The only option that is required |
| `siteTitle` | The name at the top of the admin and in the title of the page. Without it the admin shows the title of the document, and the page keeps its own title |
| `server` | The address of the API, in place of the servers in the document. Requests go to addresses under it and to no other, whatever the document or an operation says. A path such as `/api` is read against the page |
| `basename` | The path of the page that the admin is on, `/` by default |
| `adapter` | How the API departs from the conventions: an [adapter](ADAPTERS.md), or the address of one |
| `hooks` | [Functions](ADAPTERS.md#changing-requests-and-responses-with-code) that change requests and responses. They cannot take [credentials](ADAPTERS.md#credentials-in-hooks) to another address |
| `fetch` | Carries the requests for the document, the adapter, and the API, in place of the browser's own `fetch`. It gets an address for the first two and a `Request` for the API, and has to respect the request's `redirect` |
| `asksForCredentials` | `false` when the requests need no credentials from the person, because the page adds them or answers the requests itself. The admin then asks for none |
| `oidcIssuer`, `oidcClientId` | The identity provider and the client that people [sign in](#signing-in) with |
| `oidcRedirectUri` | Where the provider returns to, `/auth/callback` by default |
| `oidcScope` | `openid profile email offline_access` by default |
| `oidcAudience` | Sent to the provider as `audience`, for providers that ask which API a token is for |
| `oidcResponseType` | `code` by default |

The package describes them for TypeScript as `RuntimeConfig`.

## Credentials

The button "Server and credentials" opens a panel where a person chooses one of the servers in the document, fills in its variables, and enters the credentials the document asks for: an API key, a name and password, or an access token. Client certificates are not supported. A request is signed by [code of the page](ADAPTERS.md#changing-requests-and-responses-with-code).

Credentials are kept in memory, so a reload asks for them again, and they are sent only to the address they were entered for. [ADR 0004](adr/0004-credentials-stay-in-memory-and-with-one-origin.md) gives the reasons and the limits.

### Signing in

With `oidcIssuer` and `oidcClientId`, people sign in through an OpenID Connect provider, and the admin sends their access token to the server that was chosen when they signed in. Register the admin at the provider as a public client that uses PKCE, and allow the origin of the page if the provider asks for it:

```js
OpenAPIRestAdmin.createAdminInterface('#app', {
  openapiDocUrl: '/openapi.json',
  basename: '/admin',
  oidcIssuer: 'https://id.example.com',
  oidcClientId: 'shop-admin',
  oidcRedirectUri: '/admin/auth/callback',
});
```

The redirect address is registered in full, here `https://shop.example.com/admin/auth/callback`, and the page of the admin has to answer it. A reload resumes the session when the provider can be asked in a hidden frame.

## What the page and the API have to allow

**The document is read before anyone signs in**, without credentials, as is an adapter that is given by its address. When the document of an API needs a credential, the page supplies the document through the `fetch` option, or gives out a copy that needs none.

**An API at another address has to allow the page**, through CORS, with the methods and the headers that its credentials use. If it pages by a `Link` header, it has to expose that header. When the API cannot be changed, a [console](CONSOLE.md#forwarding) can forward the requests.

**A content security policy has to allow `'unsafe-eval'` in `script-src`**, because the forms compile the schemas of the API into code. It also has to allow the address of the script, and in `connect-src` the addresses of the document, the API, and the identity provider. The provider belongs in `frame-src` as well.

## Styles

The styles are part of the script. The admin lives in a [shadow root](adr/0006-the-interface-lives-in-a-shadow-root.md), so it leaves the page's styles alone and the page's styles do not reach it. It is as wide as the element it is in and at least as high as the window. When it is the whole page, remove the `margin` of `body`.

A page with a header of its own sets `--admin-height` on the element, or above it, to the height that is left, so that the admin does not reach below the window:

```html
<div id="app" style="--admin-height: calc(100dvh - 3.5rem)"></div>
```

## Language and theme

The admin is in English or Simplified Chinese, whichever the browser prefers, and follows the system's light or dark theme. A person can choose both in the header, and the choice is kept in `localStorage`. Text that comes from the API is shown as it is, except that descriptions in the document are formatted from Markdown and the formatting of web pages, and nothing in them runs or loads.

A page that wants to match the admin calls `watchPreferences`. The listener gets the language and the theme that are shown, now and at each change, also when it was made in another admin of the page or by the system's theme. It returns a function that stops it:

```js
const stop = OpenAPIRestAdmin.watchPreferences(({ language, theme }) => {
  document.documentElement.lang = language;
  document.documentElement.dataset.theme = theme;
});
```

## Reading a document without the interface

`readApi` reads a document, and an adapter if there is one, into the resources the admin would show. It also runs outside a browser, such as in Node, when the address of the document is complete:

```js
import { readApi } from 'openapi-rest-admin';

const api = await readApi('https://petstore3.swagger.io/api/v3/openapi.json');
console.log(api.resources.map(({ id }) => id));
console.log(api.unassigned.map(({ operation, message }) => `${operation.method} ${operation.path}: ${message}`));
```

It takes the `adapter` and `fetch` options of `createAdminInterface`. `unassigned` holds the operations that the admin leaves out, each with the reason, which shows what an [adapter](ADAPTERS.md) has to say. `unusedRules` holds the rules of the adapter that find nothing in the document. [api.d.ts](../packages/openapi-rest-admin/api.d.ts) describes the result.
