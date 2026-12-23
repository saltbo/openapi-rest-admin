# OpenAPI REST Admin

OpenAPI REST Admin reads the OpenAPI document of a REST API and gives you an admin for it: lists, records, and forms to create, change, and delete them, with no code per resource. It runs in the browser and calls your API directly.

It is for people who run services with a REST API and want to manage the data behind it. It is not a reader for API documentation.

![The books of a sample API in a table, next to the list of its resources](docs/snapshots/list.png)

Try it on well-known APIs, or on your own, at https://openapi-rest-admin.saltbo.workers.dev. The site also writes the code or the configuration below for the API you opened there.

## Embed it, or run a console

- **[Embed it](#embed-it-in-your-service)** when one service should carry its own admin. You add a script, an npm package, or a Go handler to that service, and people open the admin at an address of the service.
- **[Run a console](#run-a-console-for-several-services)** when people manage several services, or a service you cannot change. You run one image with one configuration file, and nothing is added to the services.

Both open the same admin and understand the same [adapters](#adapters).

## Embed it in your service

The examples open the sample API of the site, which can only be read. Put the address of your own document in its place.

### With a script tag

```html
<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
  </head>
  <body style="margin: 0">
    <div id="app"></div>
    <script src="https://cdn.jsdelivr.net/npm/openapi-rest-admin@0.7.0/dist/assets/openapi-rest-admin.js"></script>
    <script>
      OpenAPIRestAdmin.createAdminInterface('#app', {
        openapiDocUrl: 'https://openapi-rest-admin.saltbo.workers.dev/apis/bookstore/openapi.json',
        server: 'https://openapi-rest-admin.saltbo.workers.dev/api',
        siteTitle: 'Bookstore',
      });
    </script>
  </body>
</html>
```

Save it as `index.html` and serve the folder, for example with `npx http-server`.

### With npm

In a project with a bundler, such as one from `npm create vite@latest admin -- --template vanilla`:

```bash
npm install openapi-rest-admin
```

This is the whole `src/main.js` of that project, and the page has an element with the id `app`:

```js
import { createAdminInterface } from 'openapi-rest-admin';

document.body.style.margin = '0';
createAdminInterface('#app', {
  openapiDocUrl: 'https://openapi-rest-admin.saltbo.workers.dev/apis/bookstore/openapi.json',
  server: 'https://openapi-rest-admin.saltbo.workers.dev/api',
  siteTitle: 'Bookstore',
});
```

### With Go

```bash
go get github.com/saltbo/openapi-rest-admin/integrations/go
```

The handler answers every address under the path it is mounted at with the page of the admin, and the page loads the script of its own version from a CDN:

```go
package main

import (
	"log"
	"net/http"

	ora "github.com/saltbo/openapi-rest-admin/integrations/go"
)

func main() {
	http.Handle("/admin/", ora.New(ora.Config{
		Basename:      "/admin",
		OpenapiDocUrl: "https://openapi-rest-admin.saltbo.workers.dev/apis/bookstore/openapi.json",
		Server:        "https://openapi-rest-admin.saltbo.workers.dev/api",
		SiteTitle:     "Bookstore",
	}))
	log.Fatal(http.ListenAndServe("localhost:8080", nil))
}
```

The admin is then at http://localhost:8080/admin/.

[Embedding the admin](docs/EMBEDDING.md) covers the options, signing in through OpenID Connect, and what the page and the API have to allow, such as CORS and `'unsafe-eval'` in a content security policy.

## Run a console for several services

Save the services as `console.yaml` in an empty folder, here with two sample services:

```yaml
services:
  - id: petstore
    name: Petstore
    openapiDocUrl: https://petstore3.swagger.io/api/v3/openapi.json
    server: https://petstore3.swagger.io/api/v3
    adapter:
      version: 1
      resources:
        /pet:
          operations:
            list: { operation: GET /pet/findByStatus, query: { status: available } }

  - id: bookstore
    name: Bookstore
    openapiDocUrl: https://openapi-rest-admin.saltbo.workers.dev/apis/bookstore/openapi.json
    server: https://openapi-rest-admin.saltbo.workers.dev/api
```

Then start the console in that folder, and open http://localhost:8080:

```bash
docker run --rm -p 8080:8080 -v "$PWD:/config:ro" ghcr.io/saltbo/openapi-rest-admin:0.7.0
```

[The console](docs/CONSOLE.md) covers the whole configuration, a sign-in that services share, and services that allow no requests from other sites.

## What your API should look like

The admin works without an adapter for an API that follows these conventions, in OpenAPI 2.0 to 3.2:

- `GET /orders` answers with a list of records whose fields the document describes, alone or in an envelope such as `data` or `items`.
- `POST /orders` creates. `GET`, `PUT`, `PATCH`, and `DELETE` on `/orders/{id}` read, replace, update, and delete.
- `POST /orders/{id}/cancel` is an action of an order, and becomes a button. So does every other operation that changes something, at the nearest record or list on its address.
- Lists are paged by page number, offset, or cursor, in query parameters.

What is missing in the document is missing in the admin: it offers only what an operation can do, and lists what it left out with the reason. [The conventions](spec/README.md#conventions) are described in full there.

## Adapters

An adapter tells the admin where an API departs from the conventions, without changing the API. Petstore 3 has no address that lists its pets, so its adapter names the search that does:

```json
{
  "version": 1,
  "resources": {
    "/pet": {
      "operations": {
        "list": { "operation": "GET /pet/findByStatus", "query": { "status": "available" } }
      }
    }
  }
}
```

It is given as the option `adapter`, in the configuration of a console, or inside the document. [Adapters](docs/ADAPTERS.md) describes the format.

## Development

[CONTRIBUTING.md](CONTRIBUTING.md) says how to run the project from source. [example/simple-rest-server](example/simple-rest-server) is a small API with every operation, to try the admin against on your own machine.

## License

[MIT](LICENSE)
