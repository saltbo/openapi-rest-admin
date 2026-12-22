# ADR 0005: Simulated data belongs to the site and reads the public model

- Status: accepted
- Date: 2026-12-22

## Context

Many APIs that the site shows need an account. A visitor without one should still see the whole admin at work, and the admin should not behave differently for it, or the site would show something other than the product.

## Decision

The simulation lives in `apps/site/src/features/simulation` and answers requests in place of the network, through the `fetch` option that every page can use. The admin builds and reads its requests as it always does.

To answer, the simulation has to know what the document says: which operation a request is, where the records of a list go, how it is paged. The package gives this as `readApi`, which returns the [model](0002-one-model-for-every-document.md) the admin itself works from, adapter included. `packages/openapi-rest-admin/api.d.ts` declares the part of the model that is public.

These lost:

- A mock server in the Worker would share one state among visitors, or need storage to keep them apart.
- A second reading of the document in the site would drift from the product's, and an adapter would have to be understood twice.
- An option in the product to simulate would send every user code that only the site needs.
- `json-schema-faker` produces strings of random characters and takes no account of a document's examples, so the simulation walks the schema itself and takes its values from `@faker-js/faker`, and from `randexp` where the document gives a pattern.

## Consequences

- The members in `api.d.ts` are a public contract. The rest of the object that `readApi` returns is not.
- The simulation has no code for a particular API. What an API needs is in its document and its adapter.
- Generated addresses, hosts, and phone numbers come from the ranges reserved for examples, so nothing a visitor does with one reaches anybody.
- Business rules are not simulated. An action answers what the document describes, and changes the records only where its address and its values say how: a whole list that is emptied or replaced, an entry that is added at its own address, and a record that the action answers with.
- What cannot be simulated is said, because a visitor would otherwise learn something wrong about the API. The bar names the conditions that a list does not follow, such as a selector of Kubernetes. Deleting a list under such a condition is refused, since deleting everything would look like what the API does. A simulated file says in its name and its content that it is one.
