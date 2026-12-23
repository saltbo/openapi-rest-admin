# Adapters

An adapter tells the admin how an API departs from the [conventions](../spec/README.md#conventions). It names only the differences: whatever it leaves out is still inferred from the document.

[Petstore 3](https://petstore3.swagger.io) has no address that lists its pets. It finds them by status, and replaces a pet with `PUT /pet`. This adapter makes its pets a resource, and is kept in [example/adapters/petstore3.json](../example/adapters/petstore3.json):

```json petstore3
{
  "$schema": "https://cdn.jsdelivr.net/npm/openapi-rest-admin/adapter.schema.json",
  "version": 1,
  "resources": {
    "/pet": {
      "operations": {
        "list": { "operation": "GET /pet/findByStatus", "query": { "status": "available" } },
        "replace": "PUT /pet"
      },
      "actions": {
        "changeStatus": { "operation": "POST /pet/{petId}", "title": "Change name or status" },
        "uploadImage": { "title": "Upload an image" }
      },
      "fields": { "order": ["id", "name", "status"] }
    },
    "/pet/findByTags": { "hidden": "It finds the same pets as the pet list, by tags instead of by status." },
    "/store/inventory": { "title": "Inventory" },
    "/store/order": { "title": "Orders" },
    "/user": {
      "actions": {
        "login": { "operation": "GET /user/login", "title": "Log in" },
        "logout": { "operation": "GET /user/logout", "title": "Log out" },
        "createWithList": { "title": "Create users from a list" }
      },
      "fields": { "order": ["username", "firstName", "lastName", "email", "phone", "userStatus", "id"] }
    }
  }
}
```

`POST /pet`, `GET /pet/{petId}`, and `DELETE /pet/{petId}` are not mentioned, because the conventions already give them to a resource at `/pet`. They would also open `GET /user/login` on a page of its own, since it reads something. It does something as well, so the adapter makes it an action.

An action that the conventions give needs no `operation`, and naming one does not change what kind of resource it belongs to. They give `eviction` and `binding` to the pods of Kubernetes, named by the last word of the address. This renames the first and removes the second:

```json kubernetes
{
  "version": 1,
  "resources": {
    "/api/v1/namespaces/{namespace}/pods": { "actions": { "eviction": { "title": "Evict" }, "binding": null } }
  }
}
```

## Where it is written

For a document you do not own, pass the adapter to `createAdminInterface` as an object, or as the address of a JSON or YAML file:

```js
OpenAPIRestAdmin.createAdminInterface('#app', {
  openapiDocUrl: 'https://petstore3.swagger.io/api/v3/openapi.json',
  adapter: '/adapters/petstore3.json',
});
```

In a document you own, write the same members at its root with the prefix `x-admin-`:

```yaml petstore3
openapi: 3.1.0
x-admin-version: 1
x-admin-resources:
  /pet:
    operations:
      list: { operation: GET /pet/findByStatus, query: { status: available } }
  /pet/findByTags: { hidden: "It finds the same pets as the pet list, by tags instead of by status." }
```

## Rules for one resource

`resources` is keyed by the address of the resource, which is also its address in the admin. Without a `list` or `read` operation of its own, the address must be one that the document reads.

| Member | Says |
| --- | --- |
| `title` | What the admin calls the resource, in place of the name from the document. |
| `operations` | Which operation does `list`, `create`, `read`, `replace`, `update`, and `delete`. A value is `"GET /pet/findByStatus"`, or an object with `operation`, `query`, or both. `null` says that the resource has no such operation. A resource with `"list": null` opens its records by their identifier. Without a list, a `read` whose address asks for no value beyond those of the resource makes it a single object. |
| `actions` | What else can be done, by name: an `operation`, and optionally a `title`, a `query`, and `reachesAll`. The actions named here come first, in the order written, and the admin shows the first ones as buttons. An action acts on one record when its address asks for the record, and a form asks for any further values of the address. `reachesAll` says whether it replaces or deletes a whole list, which the admin confirms by the name of the list. Without an `operation`, a rule changes an action that the [conventions](../spec/README.md#conventions) give, and `null` removes it. Such an action is named by the last word of its address, or by its method in lower case when the address ends at the resource. Where two would share a name, each is its method and the rest of its address, as in `PUT {id}/photo`. |
| `identifier` | The field whose value stands for the record in its address. |
| `listAt`, `recordAt` | Where the records are in the response of the list, and where the record is in the response that reads one. A `listAt` for one resource also holds where the document describes the list without the object around it. |
| `pagination` | A `style` of `page`, `offset`, `cursor`, or `none`, the query `parameter` that turns the page, the `sizeParameter`, and where the total (`totalAt`) and the next cursor (`nextAt`) are. |
| `fields` | The fields that come first (`order`), the fields that are not shown (`hide`), the [columns](#columns-inside-objects) of the list (`columns`), and the fields that a new record cannot do without although the document calls them optional (`required`). A hidden field is absent from forms as well, so hiding one that the API requires makes creating a record fail. |
| `hidden` | Leaves the resource out of the admin. The value is the reason, which the admin shows beside the operations it leaves out. |

An operation is named by its method and its address, spelled as in the document. An operation belongs to one resource. A field or a place in a response is a name, such as `"data"`, or the names on the way to it, such as `["result", "items"]`. An empty array is the whole response.

`query` holds values that are sent when no other value is chosen. What a person fills in or searches for wins over them, and so do the page and its size. They win over the default that the document gives a parameter.

With `pagination`, `nextAt` says where the next page is, and `totalAt` says whether a list by number or offset has one, so a `Link` header in the response does not count. In every other case such a header still leads to the next page. A list by `cursor` with neither `nextAt` nor such a header goes on after its last record, as long as the total or a response such as `has_more` says that there is more. The cursor is then the `identifier` of that record, or its `id` when no identifier is recognized. When the admin cannot tell where a list goes on, it offers no next page and says what is missing. A response that says it has no more, as in `has_more`, ends a list without a total. Without a total, a list by number goes on for as long as its pages are full. Name the `sizeParameter` when the list has one, because without it the admin cannot tell that a page is not full. `none` turns paging off, unless `nextAt` names the address of the next page.

### Columns inside objects

A list shows the plain fields of its records. Where the telling values are inside objects, `columns` names them, and the list shows the identifier and these columns alone. The pods of Kubernetes hold almost everything that way, and the API refuses a new one without a name:

```json kubernetes
{
  "version": 1,
  "resources": {
    "/api/v1/namespaces/{namespace}/pods": {
      "identifier": ["metadata", "name"],
      "fields": {
        "columns": [["status", "phase"], ["spec", "nodeName"], ["metadata", "creationTimestamp"]],
        "required": [["metadata", "name"]]
      }
    }
  }
}
```

Without `columns`, records with hardly any plain field show the names, states, and creation times that are directly inside their objects.

## Rules for every resource

`defaults` takes `identifier`, `listAt`, `recordAt`, `pagination`, and `fields`, and two members of its own:

- `query` gives a value to every operation that has a parameter of that name.
- `postToRecord` says what `POST` on the address of a record or of a single object does: `update` or `replace`. The conventions make it an action, because in some APIs it starts something. Stripe, OpenAI, and Twilio change their records with it:

```json stripe
{ "version": 1, "defaults": { "postToRecord": "update" } }
```

A default holds for each resource it fits, meaning that the document has the field, the parameter, or the place it names. Elsewhere the conventions stay in force.

## What comes first

The admin lists resources in the order of the document. `first` names those a person comes for most, by address, and puts them before the others in the navigation and on the first page:

```json cloudflare
{ "version": 1, "first": ["/zones", "/accounts"] }
```

A resource that belongs to a record, such as the DNS records of a zone, is found there and cannot come first.

## Addresses to leave out

`leaveOut` names addresses whose operations stay out of the admin, each with the reason. In an address `*` stands for any text. Kubernetes streams the changes of every list at an address of its own, which would otherwise look like one more thing to open:

```json kubernetes
{ "version": 1, "leaveOut": { "*/watch/*": "It streams changes without an end. The lists show what is there now." } }
```

The admin lists these operations with the others that it leaves out, under the reason you give, so write it for the person who looks for one of them. To leave out one resource with everything it does, use `hidden`.

## Headers that the document leaves out

`headers` gives fixed headers to the operations at the addresses that match a pattern, written as in `leaveOut`. OpenAI answers the requests to its agents only when they name the version of that API, which its document does not mention:

```json openai
{ "version": 1, "headers": { "/agents*": { "OpenAI-Beta": "agents=v1" } } }
```

Everyone who can read an adapter can read these values, so a header that carries a credential is refused. `securitySchemes` lets each person enter it instead. `Accept` and `Content-Type` are refused too, because the admin sets them from the document.

## Credentials

`securitySchemes` corrects the ways to authenticate that a document declares. A scheme is written as OpenAPI writes it, of the type `http` with `basic` or `bearer`, or `apiKey`. Under a name the document uses it replaces that one, under another it is added, and `null` leaves one out:

```json kubernetes
{
  "version": 1,
  "securitySchemes": {
    "BearerToken": { "type": "http", "scheme": "bearer", "description": "The token of a service account." },
    "token": null
  }
}
```

Kubernetes declares its token as a header, for which a person would have to type `Bearer` before it. The adapter holds no credential. Each person enters their own.

## Which rule wins

1. A rule for the resource, in the separate adapter.
2. A rule for the resource, in the document.
3. A default, in the separate adapter.
4. A default, in the document.
5. The conventions.

This is decided for each setting. `first`, `title`, `identifier`, `listAt`, `recordAt`, `pagination`, `hidden`, `postToRecord`, and each member of `fields` are one setting, and so is every header of a pattern, every security scheme, every operation, every action, and every default query value. The query values of an operation are added to the default ones and win over them by name.

## When an adapter does not fit

An API gains and loses addresses and fields from one version to the next. A rule that names something this document does not have is not used, and neither is a default that fits no resource. Every other rule holds, and the admin opens. Its first page lists the rules that are not used, each with its place, written as a [JSON Pointer](https://www.rfc-editor.org/rfc/rfc6901), in which `~1` stands for `/`:

```
adapter#/resources/~1pet/operations/replace: The document has no operation "PUT /pets".
```

A typing error in an address shows there as well, so look at the first page after you change an adapter. [`readApi`](EMBEDDING.md#reading-a-document-without-the-interface) gives the same list as `unusedRules`, for a test that keeps an adapter and its document together.

An adapter with a mistake of its own is refused, and the admin shows every mistake with its place. That is a member or a value that the format does not have, or two rules that contradict each other, such as one operation given to two resources. An editor that understands `$schema` finds mistakes of form while you write.

`document#` in place of `adapter#` means the `x-admin-` members of the document. `version` is the version of this format, and an admin refuses one it does not know.

## Changing requests and responses with code

What an adapter cannot express, such as signing a request, is done by a page that embeds the admin, with two functions:

```js
OpenAPIRestAdmin.createAdminInterface('#app', {
  openapiDocUrl: '/openapi.json',
  hooks: {
    beforeRequest: async (request, operation) => {
      const headers = new Headers(request.headers);
      headers.set('X-Signature', await sign(operation.method, request.url, await request.clone().text()));
      return new Request(request, { headers });
    },
    afterResponse: async (response, operation) => {
      const body = await response.json();
      return Response.json(body.payload, { status: body.ok ? 200 : 400 });
    },
  },
});
```

Both receive standard [`Request`](https://developer.mozilla.org/docs/Web/API/Request) and [`Response`](https://developer.mozilla.org/docs/Web/API/Response) objects and must return one. `operation` holds the `method`, `path`, and `operationId` of the document. `beforeRequest` runs last before the request is sent, and `afterResponse` before the admin reads the status, so it also gets failed responses. Reading the API document and the adapter goes through neither.

The [`fetch` option](EMBEDDING.md#options) replaces what carries the requests, and works together with the hooks: it gets the request that `beforeRequest` returned, and `afterResponse` gets the response it gave.

### Credentials in hooks

`beforeRequest` sees the final request, with the credentials the admin attached. The admin checks what it returns, so that [credentials stay with the address they were entered for](adr/0004-credentials-stay-in-memory-and-with-one-origin.md):

- A request that was made with credentials, or with a header value a person filled in, is sent only to the origin it was made for. When `beforeRequest` returns one for another origin, nothing is sent, and the person is told why. This holds even when the function removed the credentials, because the admin cannot tell where it put them.
- Such a request never follows a redirect. When the returned request would, as one built from an address alone does, the admin sets its `redirect` back to `manual`. The redirect is reported to the person and does not reach `afterResponse`.
- A request made without either may go anywhere.

The admin checks only the request that is returned. A function that sends a request of its own, or writes credentials somewhere, is responsible for them.
