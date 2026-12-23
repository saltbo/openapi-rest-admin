# The Console

The console gives the admins of several services in one place. It is an image with a server and one configuration file. [compose.yaml](../compose.yaml) runs it with the [example configuration](../example/console/console.yaml):

```bash
docker compose up --build
```

The console is then at http://localhost:8080.

## Configuration

The server reads `/config/console.yaml` when it starts, in YAML or JSON. To add or change a service, edit the file and restart the container. A mistake keeps the server from starting, and its message names the place.

```yaml
title: Acme

introduction: |
  Everything we run, in one place. Start with [orders](/s/orders).

oidc:
  issuer: https://id.example.com
  clientId: console

services:
  - id: orders
    name: Orders
    group: Commerce
    description:
      en: Takes and ships orders.
      zh-CN: 接收并发出订单。
    openapiDocUrl: https://orders.example.com/openapi.json
    server: https://orders.example.com/v1
    auth: oidc

  - id: stock
    name: Stock
    group: Commerce
    openapiDocUrl: /files/stock.json
    server: https://stock.internal.example.com
    adapter: /files/stock-adapter.yaml
    forwarded: true
```

Everyone who opens the console can read this file, so it must not hold secrets. The server refuses settings it does not know.

| Setting of a service | Meaning |
| --- | --- |
| `id` | Its place in the address of the console, `/s/<id>`. Lowercase letters, digits, and hyphens |
| `name`, `group`, `description` | What the first page shows. `group` and `description`, a line about the service, are optional |
| `facts` | A list of `name` and `value`, such as a version or an owner. Facts of the same name stand in one column of the first page |
| `openapiDocUrl` | The address of the OpenAPI document |
| `server` | The address of the API. Requests go to addresses under it and nowhere else, whatever the document says |
| `adapter` | How the API departs from the conventions: an [adapter](ADAPTERS.md), or the address of one |
| `auth` | `entered`, the default, or `oidc` |
| `forwarded` | `true` sends the requests through the console's server |

At the top, `introduction` is Markdown that the first page shows under the title, above the list of services. When it is there, the title is the heading of the page. Links in it may lead to pages of the console, such as `/s/orders`. `introduction`, `description`, `group`, and the parts of `facts` each take one text, or a text for each language of the interface, `en` and `zh-CN`, both required. The text in the language of the interface is shown, also after a person changes it.

[console.schema.json](../packages/openapi-rest-admin/console.schema.json) describes the whole format, for editors as well. Files in `/config/files` are served under `/files`, which is a place for documents and adapters that no service gives out. The folder has to exist when the server starts.

The server listens on the port in `PORT`, 8080 by default, and answers `/health`.

## Signing In

With `auth: entered`, people enter the credentials that the document of the service asks for. They stay in memory and are sent to that service only.

With `auth: oidc`, the service receives the access token of the sign-in that all such services share. Register the console at the provider as a public client that uses PKCE, with the redirect address `https://<console>/auth/callback`, and allow the origin of the console if the provider asks for it. Every service with `auth: oidc` receives the same token and could use it at the others, so declare it only for services that trust one another.

When a provider answers at more addresses than its issuer, as Amazon Cognito does, list the others under `oidc.origins`. Otherwise the content security policy of the page blocks them.

The document and an adapter that is given by its address are read before anyone signs in, without credentials. When a service gives its document only to people who are signed in, put a copy of the document into `/config/files`.

## Forwarding

A browser refuses to call an API that does not allow requests from the console's address. Either allow that address at the API, or set `forwarded: true`, and the console's server carries the requests for the document, the adapter, and the API.

Whoever can open the console can then reach that service through it. Do not forward a service that relies on its network for protection, unless access to the console is restricted. Services that sign people in with cookies do not work through forwarding. [ADR 0008](adr/0008-forwarding-is-a-narrow-door.md) says what the server lets through.

The container has to reach the service: `localhost` in the configuration of a forwarded service is the container itself. Give Node the certificate of a private authority through `NODE_EXTRA_CA_CERTS`.

## Behind a Proxy

The server speaks plain HTTP, so put it behind a proxy that adds TLS. Signing in needs HTTPS, except on `localhost`. The console has to be at the root of its host.

The page's content security policy allows `'unsafe-eval'` for scripts, because forms compile the schemas of the API into code. A stricter policy added by a proxy stops the console.

## In a Page of Your Own

`createConsoleInterface` from the npm package shows the same console in any page. It takes the configuration or its address, and the options `basename` and `codeOf`, which gives [code](ADAPTERS.md#changing-requests-and-responses-with-code) for a service, and says with `asksForCredentials: false` that the page takes care of its credentials:

```javascript
import { createConsoleInterface } from 'openapi-rest-admin';

createConsoleInterface('#app', '/console.yaml', {
  basename: '/admin',
  codeOf: ({ id }) => (id === 'orders' ? { hooks: { beforeRequest: sign } } : undefined),
});
```

`forwarded` needs the server of the image. The redirect address of the sign-in is then `auth/callback` under `basename`.
