# ADR 0007: The console is part of the package, and its image is an app

- Status: accepted
- Date: 2026-12-22

## Context

One deployment has to cover several services, with the same admin and the same adapters as an embedded one. People run it from an image whose configuration they change without a build, and the project's site is to show it as well.

## Decision

**The package exports the console** as `createConsoleInterface`, next to `createAdminInterface`. A service in the console is the admin of that service, opened by the same code, under a path of its own. `apps/console` holds only what an image needs: the page that calls the export, and the server that gives out the page, the configuration, and [forwarded requests](0008-forwarding-is-a-narrow-door.md). It uses the package through its public entry, as [ADR 0001](0001-the-site-is-a-consumer-of-the-package.md) asks of every app.

Keeping the console in the app was the smaller package. It lost because the site would then have to import from another app, or be built differently from what people deploy.

**The configuration is data.** It is a YAML or JSON file that a [schema](../../packages/openapi-rest-admin/console.schema.json) describes, it is read when the server starts, and everyone who opens the console can read it. So it refuses settings it does not know, and addresses that hold a password, instead of publishing a secret someone put there. The server and the page read it with the same function, and a mistake stops the server before it answers anyone. A page that calls the export itself can add code for a service, as an embedding page can. The first page may explain itself with an introduction and a line for each service, which belong to the configuration because the people who run the console are the ones who know what its services are for. A text may be given for each language, since the interface has two and a console serves people of both.

**A service names its server.** The document's own servers do not count, because the console decides on the server's address where credentials and forwarded requests may go, and a document is not the administrator's word.

**One service at a time is shown, at `/s/<id>`.** Each keeps its own connection, records, and credentials while a person moves between them. A console with one service opens it at the same address without a list or a switch, so that links still work when a second service is added.

## Consequences

- Changing the `id` of a service breaks links to it.
- The page and the server need the same version of the package, which the image guarantees.
- The bundle for a script tag carries the console, also on pages that embed a single admin.
