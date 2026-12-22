# Agent instructions

OpenAPI REST Admin generates an admin for an API from its OpenAPI document, and is published to npm as `openapi-rest-admin`. It is not an API documentation reader; [spec/README.md](spec/README.md) holds the positioning.

This project is maintained under Saltbo's handbook (`skills show bstack-handbook`). This file holds only its facts and its exceptions.

## Handbook

Types: cf-workers, docker-service
Stage: development (confirmed by the owner on 2026-12-22: nobody uses it in production)
Facts: trunk `master`; gate `pnpm verify`; the npm name `openapi-rest-admin` and its `createAdminInterface` entry stay as released, because pages load them from a CDN without a version; production is the Worker `openapi-rest-admin` at https://openapi-rest-admin.saltbo.workers.dev, which Workers Builds deploys from `master`; the image of the console is `ghcr.io/saltbo/openapi-rest-admin`, and we do not run it; a tag `vX.Y.Z` on `master` starts `release.yml`, which publishes the npm package and the image, and the versions in the repository are written by it through `scripts/set-version.ts`, never by hand
Preview: Workers Builds gives every other branch `https://<branch, slashes as dashes>-openapi-rest-admin.saltbo.workers.dev` and comments the address on the PR; the console has none
Exceptions: none

## Where things are

- `packages/openapi-rest-admin` is the product. `integrations/go` loads its published files from a CDN, in the version that `release.yml` writes into the commit it tags as `integrations/go/vX.Y.Z`.
- `apps/site` is the site the Worker serves, and a consumer of the product's public entry only ([ADR 0001](docs/adr/0001-the-site-is-a-consumer-of-the-package.md)). It is a console over the APIs in `public/config.json`: with data simulated in the browser under `/` ([ADR 0005](docs/adr/0005-simulated-data-belongs-to-the-site.md)), and with the real APIs under `/live`. The documents in `public/apis` and what the admin finds in them, in `matrix`, are generated ([ADR 0010](docs/adr/0010-the-site-keeps-reduced-documents.md)), and the adapters are written by hand. An address of the site outside `public/_redirects` answers 404, so a new page is added there. Its Worker serves the read-only sample API under `/api`. What a visitor brings to `/try` is untrusted: read [ADR 0009](docs/adr/0009-a-visitors-api-is-untrusted.md) before changing it.
- `docs/ADAPTERS.md`, `docs/CONSOLE.md`, and `docs/EMBEDDING.md` are for users. A test of the site opens every example of an adapter with the API that its code block names, such as `json stripe`.
- `apps/console` is the image of the console, another consumer of the public entry ([ADR 0007](docs/adr/0007-the-console-is-part-of-the-package.md)). Its forwarder handles other people's credentials: read [ADR 0008](docs/adr/0008-forwarding-is-a-narrow-door.md) before changing it.
- The site's unit tests run against the built package, and `pnpm test:e2e` against the built site, so run `pnpm build` first. `E2E_BASE_URL` points it at a deployment of the checked-out commit instead, and waits until that commit is served, and `E2E_PORT` moves the local server off port 4173 when several worktrees run at once. The console's tests start their own servers, and `E2E_IMAGE` runs them against an image on Linux.
- Two weekly workflows can also be started by hand. `upstream.yml` compares the vendors' latest documents with the matrix and keeps one issue about what is lost, which its `trial` input demonstrates. `mutation.yml` reports the mutants that no unit test catches.
