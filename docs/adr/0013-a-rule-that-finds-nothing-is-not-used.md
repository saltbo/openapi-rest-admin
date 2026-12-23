# ADR 0013: A rule that finds nothing is not used, and the admin says so

- Status: accepted
- Date: 2026-12-23

## Context

[ADR 0003](0003-an-adapter-is-one-format-in-two-places.md) first made every rule that fits nothing an error that stops the admin. An adapter is written against one version of an API, and people run others. The adapter for Kubernetes 1.38 stopped the admin of a cluster with 1.37 because it leaves out addresses that this cluster does not have, and the adapter for Gitea did the same to a release a little older than its document. A person who came to manage their server could do nothing, and the cause was a rule about something they would never have seen.

The error also had a purpose. Someone who writes an adapter has to notice a typing error in an address.

## Decision

**What depends on the document is not fatal.** An address, an operation, a parameter, or a field that a rule names and the document does not have makes that rule unused. So does a default that fits no resource. Every other rule holds, and what the unused rule spoke of follows the conventions.

**What is wrong with every document is refused.** That is a member or a value the format does not have, an unknown version, a credential, and rules that contradict each other: one operation for two resources, or a list that would change something. No version of the API makes these right, and guessing which of two rules was meant would show a person something wrong.

**The first page lists the unused rules**, below what the admin leaves out, each with its place in the adapter. Someone who writes an adapter looks there after a change, and someone who uses it can go on without reading it. `readApi` returns the same list as `unusedRules`, and the site's tests ask that it is empty for every preset, because there an adapter and its document are kept together.

Alternatives that lost:

- A message in the browser's console. Those who write an adapter for a console of services do not look there.
- A notice over every page. It would tell each daily user about something they cannot change.
- A strict mode for authors. It is a setting that has to be known before it helps, and the list on the first page needs none.
- A range of versions in the adapter. Many documents carry a version that says nothing about their addresses.

## Consequences

- A typing error in an address no longer stops the admin, so it can be overlooked by someone who does not open the first page.
- When an API drops an operation that an adapter names as the list of a resource, the conventions decide about that address, and the resource may look different or be gone.
- The weekly comparison with the vendors' documents reports a rule that no longer finds anything as a loss.
