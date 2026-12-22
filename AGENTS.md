# Agent instructions

OpenAPI REST Admin generates an admin for an API from its OpenAPI document, and is published to npm as `openapi-rest-admin`. It is not an API documentation reader; [spec/README.md](spec/README.md) holds the positioning.

This project is maintained under Saltbo's handbook (`skills show bstack-handbook`). This file holds only its facts and its exceptions.

## Handbook

Types: cf-workers
Stage: development (confirmed by the owner on 2026-12-22: nobody uses it in production)
Facts: trunk `master`; gate `pnpm verify`; the npm name `openapi-rest-admin` and its `createAdminInterface` entry stay as released, because pages load them from a CDN without a version; production is the Worker `openapi-rest-admin` at https://openapi-rest-admin.saltbo.workers.dev, which Workers Builds deploys from `master`
Preview: Workers Builds gives every other branch `https://<branch, slashes as dashes>-openapi-rest-admin.saltbo.workers.dev` and comments the address on the PR
Exceptions: none

## Where things are

- `packages/openapi-rest-admin` is the product. `integrations/go` loads its published files from a CDN.
- `apps/site` is the site the Worker serves, and a consumer of the product's public entry only ([ADR 0001](docs/adr/0001-the-site-is-a-consumer-of-the-package.md)). It reads its options from `public/config.json` when it loads, and its Worker serves the read-only sample API under `/api`. An entry of `samples` there opens under its own name, and `simulated` answers its requests in the browser ([ADR 0005](docs/adr/0005-simulated-data-belongs-to-the-site.md)).
- The site's unit tests run against the built package, and `pnpm test:e2e` against the built site, so run `pnpm build` first. `E2E_BASE_URL` points it at a deployment instead, and `E2E_PORT` moves the local server off port 4173 when several worktrees run at once.
