# ADR 0010: The site keeps reduced copies of the documents it shows

- Status: accepted
- Date: 2026-12-22

## Context

The documents of public APIs change without notice, some cannot be read from another site, and the largest has 32 MB. A rule of an adapter that no longer finds what it names is [not used](0013-a-rule-that-finds-nothing-is-not-used.md), so a change upstream can quietly make an admin worse. The Workers plan limits a file to 25 MB.

## Decision

The site serves its own copies from `apps/site/public/apis/<id>`, each beside its adapter and its licence. `pnpm --dir apps/site presets` downloads them from the sources in `public/config.json`, which name a fixed revision where the vendor has one, and leaves out what the admin does not read: the answers that report an error, extensions, further examples, and components nothing refers to. Sample credentials are blanked, because GitHub refuses a push that holds anything in the form of a real one. Every copy names its source and says that it was changed, as its licence asks.

What the admin finds in each copy is recorded in `apps/site/matrix/<id>.json`, the matrix, from the model that `readApi` returns: its resources with their identifiers and number of fields, the operations it covers, the reason for each one it leaves out, and the rules of the adapter that find nothing. The site shows its coverage from these files. A unit test fails on any difference between them and what the admin finds, so a loss has to be fixed or accepted in the open, and an improvement becomes the new bar. `pnpm matrix` accepts what is found. Recording only counts was smaller, and lost because one resource gained would hide another one lost, and a failure could not name it.

Every week the latest documents of the vendors are compared with the matrix, and a loss is reported in one issue. The copies and the matrix are never changed by that run, because a change upstream may need a change to the adapter or the product. What a vendor removed is not a loss.

`real` in `public/config.json` says how far the real API of a preset was verified, and the site shows it at every preset:

| Value | Verified |
| --- | --- |
| `changed`, `read` | In a browser without an account: records were added, changed, and deleted, or only read. |
| `account` | Not with an account. A person may enter a key, because the API lets the site send requests. |
| `account-changed`, `account-read` | The same, tried with an account: records were added, changed, and deleted, or only read. |
| `own` | On a server that was started for it. The API has no public one. |
| `blocked` | With an account through a console, because the API lets no other site send requests. |
| `down` | Not at all, because its public test server does not answer. |

An API is offered with real data unless it is `own`, `blocked`, or `down`. `own: true` lets a visitor connect a server of theirs.

## Consequences

- What the reduction leaves out has to follow what the product reads. When the product starts to read a further member of a document, `scripts/reduce.ts` keeps it and the copies are made again.
- An update of a document can invalidate its adapter. The unit tests of the site open every preset, so this shows before a deployment.
