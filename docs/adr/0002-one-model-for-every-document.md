# ADR 0002: Every document becomes one model before resources are inferred

- Status: accepted
- Date: 2026-12-21

## Context

OpenAPI 2.0, 3.0, 3.1, and 3.2 say the same things in different ways: where a response keeps its schema, how a field may be empty, how a list names its records. Rules about resources that handle each version themselves fail on the version they forgot, which is how resources from 2.0 documents came out without fields. Documents also reach tens of megabytes, and definitions in them refer to each other in circles, so expanding every reference in advance does not end or does not fit.

## Decision

The kernel in `packages/openapi-rest-admin/src/shared/api/openapi` has two layers. The first upgrades a document of any version to the 3.1 form and turns it into operations. The second infers resources from those operations by the [conventions](../../spec/README.md#conventions), and never sees a version.

Definitions are resolved one level at a time, when something asks, and each result is kept. Only the record of a resource that someone opens and the form of a request that they start are expanded, and only a few levels deep.

Standard work is left to libraries:

- `@scalar/openapi-upgrader` for the versions. `swagger2openapi` covers only 2.0 and has had no release since 2021.
- `js-yaml` for YAML. `yaml` took seven times as long on a document of five megabytes.
- `json-schema-merge-allof` for `allOf`. It has had no release since 2021 either, and is used because the form library already ships it.

Parsers that also validate or bundle, such as `@apidevtools/swagger-parser`, were left out: they reject documents that can be used in part, and expand everything in advance.

## Consequences

- An operation the conventions do not cover is reported with a reason, never fitted in. Adapter configuration builds on that report.
- A new version of OpenAPI is a matter for the first layer.
- A definition that is broken or lives in another file is reported, and the rest of the document still works.
- A `POST` to a word under a record is read as an action of the record when nothing else uses the address. Without this most real APIs would show none of their actions. The word is what tells an action from a change, since a change goes to the record itself. The admin asks before running one, so a wrong reading does nothing until a person agrees, and an adapter renames or removes the action.
