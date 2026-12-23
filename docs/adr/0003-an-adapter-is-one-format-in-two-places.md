# ADR 0003: An adapter is one format, written in the document or apart from it

- Status: accepted
- Date: 2026-12-21

## Context

An API that departs from the conventions is connected by saying how it differs. Its owner can say so in the document. Someone using another party's API cannot change the document. People keep what they write, so the format is a public contract.

## Decision

The [adapter](../ADAPTERS.md) is one structure with a version. In a document, its members stand at the root under the prefix `x-admin-`, and the rest is the same. Both are read by one schema, `packages/openapi-rest-admin/adapter.schema.json`, and laid over each other before resources are inferred.

- **At the root, not beside each path or operation.** Documents are mostly generated from code, and generators let their users add members to the root while few allow them on a path. One shape also means that rules move between the two places unchanged.
- **Operations are named by method and address.** `operationId` is optional, and third-party documents leave it out or repeat it.
- **Rules feed the inference instead of patching its result.** A resource declared by its list still gets its other operations, its parent, and its children from the conventions, so an adapter holds only the differences.
- **A rule for one resource wins over a rule for all of them, wherever each is written.** The author of the document knows its exceptions, and a general rule from outside should not undo them.
- **A rule that finds nothing is not used, and the admin says so.** [ADR 0013](0013-a-rule-that-finds-nothing-is-not-used.md) holds the reasons and what is refused.

OpenAPI Overlay was considered for the separate file. It edits the document, so each rule would be an edit of `x-admin-` members at a JSONPath, and a mistake would be reported against the edited document instead of the file that holds it.

Code is accepted only from the page that embeds the admin, as functions. An adapter is data, so a console or the public site can take one without running what a visitor wrote.

## Consequences

- Adding a member keeps the version. Removing one or changing its meaning raises it.
- A parameter or a field that the document does not declare cannot be named in an adapter, apart from a fixed header. The hooks cover such an API.
