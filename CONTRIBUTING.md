# Contributing

Report a bug with the steps, the browser, and the part of the OpenAPI document it happens with. For a new feature, open an issue first, so that it can be held against the [positioning](spec/README.md) before anyone builds it.

## Running it

You need Node.js 22.19 or later, pnpm, and Go for the tests of the Go module.

```bash
pnpm install
pnpm dev
```

This serves the site at http://localhost:8787, with data simulated in the browser. To open an API of your own, give its document at http://localhost:8787/try.

To work on the package with hot reload, run `pnpm --filter openapi-rest-admin dev` and add the address of a document to the page as `?document=`.

## Where things are

```
packages/openapi-rest-admin/   The product, published to npm
apps/site/                     The site, which uses the public entry only
apps/console/                  The image of the console: its page, its server, and forwarding
integrations/go/               The handler for Go services
e2e/                           End-to-end tests of the site and the console
apps/site/matrix/              What the admin finds in the document of each well-known API
spec/                          Product behavior, and the project's own lint rules
docs/adr/                      Architecture decisions
UX.md, DESIGN.md               Interaction rules and visual design
```

## Before a pull request

```bash
pnpm exec playwright install --only-shell chromium
pnpm verify
```

`pnpm verify` is what CI runs. Commits follow [Conventional Commits](https://www.conventionalcommits.org), because the release notes are made from them.

When a test says that the admin reads the document of a well-known API differently than the matrix, fix what got worse. If the change is intended, accept it with `pnpm matrix <id>`, commit the files, and say why in the pull request.

`MUTATE_UNIT=site pnpm exec stryker run --mutate '<files>'` shows which bugs the tests would miss. The whole repository is tested this way every week.

## Releasing

Push a tag `v1.2.3` on `master`. The [workflow](.github/workflows/release.yml) takes the version from it, publishes the npm package and the image, tags the Go module, and commits the version to `master`.
