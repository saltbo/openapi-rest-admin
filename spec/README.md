# OpenAPI REST Admin

## Positioning

OpenAPI REST Admin generates an admin for an API from its OpenAPI document. It is for people who run services with a REST API and need to browse and change the data behind it without building an interface for each resource.

It is used in two forms:

- **Embedded.** A service carries the admin inside itself, as the admin of that one service.
- **Console.** One deployment covers several backend services, and people enter each service's admin from the same place. [The console](../docs/CONSOLE.md) says how to run it.

### Which APIs it supports

It reads OpenAPI 2.0, 3.0, 3.1, and 3.2, in JSON or YAML, as long as the document is one file. It promises to work for APIs that follow its [conventions](#conventions). An API that departs from them is connected through an [adapter](../docs/ADAPTERS.md) that says how it differs. The admin does not guess: what it cannot tell from the document it leaves out, and says why.

### What it does not do

- It is not a reader for API documentation, as Swagger UI and Scalar are.
- It is not a hosted service. Whoever uses it runs it.
- It has no account system. People sign in through the identity provider of the services they administer.
- It does not keep API credentials on anyone's behalf.
- Services are added to a console in its configuration, not in its interface.

## Conventions

An API follows the conventions when its document shows the following.

**A resource is a place that can be read**: a collection of records, a single object, or something else, such as a text or a file. [ADR 0011](../docs/adr/0011-a-resource-needs-no-list.md) says why there are these three.

**A list is a collection.** `GET` answers with JSON, and the document names the fields of the records in it. A list of plain values has one field, named after the resource, and one whose records are not described takes its fields from what arrives. The list is the response itself, or stands in an envelope under the name of the resource (`users` or `active_users` for `/users`), or under `data`, `items`, `list`, `results`, `result`, `records`, or `content`. The envelope may itself be inside `data`, `result`, `response`, or `_embedded`. When records have addresses under the list, any other name will do if it is the only list of records in the response. A list of `errors`, `warnings`, or `messages` never counts, and an object with an `id` of its own is a record rather than an envelope.

**A record that is read alone makes a collection too.** When `GET` on an address that ends in a parameter answers with an object, and nothing lists what stands before the parameter, as with `/user/{username}`, the collection has no list. Its records are opened by their identifier. When the address before the parameter reads an object of its own, as `/user` does beside `/user/{account_id}`, what stands behind the parameter is a single object that asks for the value.

**Any other object is a resource by itself.** `GET` on an address that ends in a word and answers with a JSON object, such as `/v1/tax/settings` or `/repos/{owner}/{repo}/branches/{branch}/protection`, reads a single object. So does one with a list of plain values that `POST` at the same address takes back, because it is a setting. An answer with several lists of which none is named for the resource is read as an object as well, unless it is paged or records have addresses under it. The object is named by the summary of the operation that reads it, or else by the last words of its address.

**Everything else that `GET` answers is content.** The document says whether that is a text, a plain value, a file, or a yes or no, which is an answer without content. A redirect leads to a file. When the document describes no answer, the admin shows what arrives. Only a stream of events stays out.

**The address is what makes a resource unique**, not its name. A list is named by the last word of its address. When the document names a schema with the same letters, as with `/ingressclasses` and `IngressClass`, the title keeps the words of the schema apart. A format at the end, such as `.json`, and a closing slash make no difference to which operations belong together.

**Operations have one purpose each.** On the list, `GET` lists and `POST` creates. On the address of a record, which is the address of the list and one parameter, `GET` reads, `PUT` replaces, `PATCH` updates, and `DELETE` deletes. On a single object the same methods act on the object. `POST` on a record is an action with the title of the document, because some APIs change the record with it and others start something. An adapter can say that it updates or replaces. `POST` on a single object creates it when `PUT` or `PATCH` stands beside it. Without them it changes the object when at least half of the values it takes are fields of the object, and creates it when `DELETE` stands beside it. In every other case it is an action too.

**Every other operation that changes something is an action of the nearest place on its address.** `POST /users/{id}/send_reminder` and `DELETE /users/{id}/notes/{noteId}` are actions of a user, and `POST /users/import` is one of the list. When nothing on the address can be read, as with `POST /login`, the operation is an action of its tag. `PUT` on the address of an entry is an action of the list when it takes no content, as with `/user/starred/{owner}/{repo}`, and asks for the value that names the entry. An action is named by its summary, or else by the last words of its address, and asks for the values that the place does not give. [ADR 0012](../docs/adr/0012-every-change-is-an-action-somewhere.md) says why.

**`PUT` and `DELETE` on the address of a list reach the whole list**, also when nothing reads the list and only its records have addresses. The admin asks for the name of the list before it runs one. An adapter can say that such an operation touches only what it names, or that another one reaches everything.

**A resource belongs to the nearest one on its address.** `/users/{id}/posts` is a child of `/users`, also when fixed words stand between them, and an object can have children as a record does. When no list gives the values its address goes through, as with `/repos/{owner}/{repo}/issues`, the resource says which must be entered.

**The identifier is the field that the address parameter names.** `{id}` names `id`. `{userId}` names `userId`, or else `id`, because the rest of the name is the resource. `{user}` names `id` when their types agree. A record that keeps its name in a `metadata` object is identified by the field there that has the parameter's name. When no field matches, the identifier is not recognized.

**Paging is by page number, by offset, or by cursor**, told by the names of the list's query parameters. A page number starts at one unless the parameter's default, or else its minimum, is zero. The next page is the one the response names: in a `Link` header, or in a field such as `next_cursor` or `next`. A cursor list that only says whether there is more, as in `has_more`, continues after the identifier of its last record. A list without any of these comes whole, and the admin divides it into pages.

**Requests follow the document.** Parameters are written in their declared style, and a record is sent as JSON or as a form, whichever the operation takes. JSON is used when it takes both. An operation's own servers come before those of the document.

**Credentials are those the operation's security requirements name**: an API key, basic authentication, or a token for bearer, OAuth 2, and OpenID Connect. When the document declares schemes and no requirement, one that was entered is sent. An adapter can add, replace, and leave out schemes. How they are held is in [ADR 0004](../docs/adr/0004-credentials-stay-in-memory-and-with-one-origin.md).

## Records

Scenarios are in [features/](features/), the project's own lint rules in [rules/](rules/), and the architecture decisions in [docs/adr/](../docs/adr/).
