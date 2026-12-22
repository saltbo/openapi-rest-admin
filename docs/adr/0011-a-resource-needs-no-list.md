# ADR 0011: A resource needs no list

- Status: accepted
- Date: 2026-12-22

## Context

A resource was a list of records. Everything else an API offers was left out: records that can only be opened by an identifier, such as the users of Petstore, and settings that exist once, such as the protection of a branch. In the preset APIs that was more than a third of all operations. The admin has to reach them without turning into a list of endpoints, so each needs a place where a person would look for it.

## Decision

A resource is a place in the API that something can be read from. It has one of two kinds, and its operations keep their purposes in both:

| Kind | What stands at the address | Its page |
| --- | --- | --- |
| `records`, with `list` | A collection that the API lists | The list, and a page for each record |
| `records`, without `list` | A collection whose records are only read one at a time | A form that asks for the identifier, and a page for each record |
| `object` | One JSON object | The object itself |

The shape of an answer decides, in this order: a list of described records, then an object. `GET` on an address that ends in a parameter reads a record of the collection before it, also when nothing lists that collection. The [conventions](../../spec/README.md#conventions) hold the exact rules.

**A place belongs to the nearest place above it.** Its parent is the closest resource on its address. With a parent it is reached from the page of that record or object, and by search. Without one it stands in the navigation under its tag. Method and path never become an entry of their own.

**An operation that reads nothing back is not a resource.** An address that is only written has nothing to show on a page. It becomes an action of the nearest place, by the same rule for parents: of the record or object whose address it extends, else of the list, else of its tag. The existing actions of a record already follow this, and an object carries actions in the same field. Actions on a collection as a whole belong to the list. So far the admin offers only the actions of records that the conventions or an adapter name, and lists the other operations as left out, with their reason.

**A list of plain values stays a list.** Values without fields fit the kind `records` with a single column, so they need no third one. The admin does not make such lists yet: it shows one that is inside an object with that object, and leaves out one that is the whole answer. A download is an answer that a page or an action offers, not a kind of resource.

The kind is part of the model and not worked out by each page from the operations, because an object and a record without a list both have only `read`, and differ in what their address asks for.

Alternatives that lost:

- Records and objects without a list as actions called "Get …". It needs no new page, and it is the list of endpoints that this is not to become.
- An object as a list with one record. It would offer paging, search, and an identifier that do not exist.
- Lists only, with an adapter naming the rest. Cloudflare alone would need more than a thousand rules.

## Consequences

- Code that needs a list asks for a `ListedResource`, so the compiler finds a page that forgot the other cases.
- An answer that holds several lists, and is not paged, is shown whole as one object. One that is paged stays out, because showing its first page as the whole would be wrong.
- The adapter can say `"list": null`, name a `read` operation without a record to make an object, and give a resource a `title`. `leaveOut` removes addresses that would only repeat others, such as the watch addresses of Kubernetes.
- A covered operation is one that a page offers to a person. Coverage is counted from the same model as the pages.
- A write whose values have another form than what is read cannot be filled in completely. The form names what is missing, because replacing an object would lose it silently.
