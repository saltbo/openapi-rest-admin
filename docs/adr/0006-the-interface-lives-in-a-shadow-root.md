# ADR 0006: The interface lives in a shadow root

- Status: accepted
- Date: 2026-12-22

## Context

The admin is embedded in pages it does not own. Its stylesheet resets elements and sets sizes from the root font size, and the page's stylesheet does the same for its own purposes. Either can break the other. One page may also hold several admins, one for each service.

## Decision

**`createAdminInterface` renders into an open shadow root** inside the element it is given, and starts by discarding what that element would inherit. The stylesheet is part of the bundle and is adopted by the shadow root, so a page adds one script and no stylesheet. Nothing is written to the page's `head`, `html`, or `body` styles, except that an open panel or dialog keeps the page from scrolling behind it. The admin is at least as high as the window, unless the page sets the custom property `--admin-height`, which a page with a header of its own sets to the height that is left. The reset leaves custom properties alone, so this one reaches the admin.

**What opens over the page stays in the shadow root.** Menus, panels, and dialogs of Base UI go to `document.body` unless told otherwise, where the stylesheet does not reach. The build gives each of these portals the admin's own surface as its container, so that the installed shadcn/ui components remain as they were installed.

**The build adapts Tailwind's output to a shadow root.** `rem` becomes `px`, because `rem` follows the page. The starting values that Tailwind registers with `@property` are always set, because a shadow root cannot register them.

**An admin keeps its state in one object that belongs to its call**: connection, session, fetched data, and messages. There is no module-level state, so several can run side by side. Language and theme are the exception. They are the person's choice, and are stored once per origin.

Prefixed class names would keep the admin's rules off the page but not the page's rules off the admin. An iframe isolates both ways, but it breaks the shared address and history, and needs a document of its own to be served.

## Consequences

- A page cannot restyle the admin with its own CSS.
- A test or script that looks into the admin has to pierce the shadow root, which Playwright does by itself and `document.querySelector` does not.
- A new shadcn/ui component with a portal works without changes. A portal from another library has to be given the surface.
- Two admins in one page share the browser's one address, so only one of them can be shown by it at a time.
