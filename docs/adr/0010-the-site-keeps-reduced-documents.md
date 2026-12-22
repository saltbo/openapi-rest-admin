# ADR 0010: The site keeps reduced copies of the documents it shows

- Status: accepted
- Date: 2026-12-22

## Context

The documents of public APIs change without notice, some cannot be read from another site, and the largest has 32 MB. An adapter is checked strictly against its document, so a change upstream can stop an admin from opening. The Workers plan limits a file to 25 MB.

## Decision

The site serves its own copies from `apps/site/public/apis/<id>`, each beside its adapter and its licence. `pnpm --dir apps/site presets` downloads them from the sources in `public/config.json`, which name a fixed revision where the vendor has one, and leaves out what the admin does not read: descriptions of errors, extensions, further examples, and components nothing refers to. Sample credentials are blanked, because GitHub refuses a push that holds anything in the form of a real one. Every copy names its source and says that it was changed, as its licence asks.

The coverage that the site shows is counted when it is built, by `scripts/coverage.ts`, from the model that `readApi` returns. A number written by hand would be wrong after the next change to a convention.

A preset is offered with real data only after its anonymous requests were tried in a browser. `live` in `public/config.json` says so.

## Consequences

- What the reduction leaves out has to follow what the product reads. When the product starts to read a further member of a document, `scripts/reduce.ts` keeps it and the copies are made again.
- An update of a document can invalidate its adapter. The unit tests of the site open every preset, so this shows before a deployment.
