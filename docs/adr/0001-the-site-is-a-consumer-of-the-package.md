# ADR 0001: The site is a consumer of the package

- Status: accepted
- Date: 2026-12-22

## Context

The product is the npm package `openapi-rest-admin`, which people embed in their own service or deploy as one console for several services. The repository also runs a public site that shows it working. A site built from the package's sources would keep working when the published package does not, and features added for the site would pass for features of the product.

## Decision

The repository is a pnpm workspace with the product in `packages/openapi-rest-admin` and the site in `apps/site`. The site uses the product as an installed dependency, through the package's public entry and its published stylesheet. [rule: openapi-rest-admin/site-uses-the-public-entry]

One package holding both was simpler to build, and lost because nothing in it separates what users receive from what only the site has.

## Consequences

- A capability the site needs is either public in the package, where every user has it, or the site's own.
- The site builds against the package's build output, so the package is built first.
- Another app in this repository follows the same boundary.
