# ADR 0009: A visitor's API is opened from a link that shows where it leads

- Status: accepted
- Date: 2026-12-22

## Context

The site opens an API from a document and an adapter that a visitor gives, and lets them pass the result on as a link. Whoever opens such a link trusts the site's address, while its content was written by a stranger. An admin asks for credentials, so a link could be made to collect them.

## Decision

**A link opens a page that says where it leads, and nothing is loaded until the visitor agrees.** The page names the document, says whether there is an adapter, and shows the one address that requests and credentials go to. A link cannot open the admin directly: `/own` shows only what this tab was given at `/try`. `/try?api=<preset>` uses the site's own document and adapter, and the visitor types the address of the server, so such a link cannot carry one.

**The address of the API is part of the trial, and it overrides the document.** It is passed to the admin as `server`. Otherwise a document could change its servers after the visitor had looked.

**The whole trial is in the fragment of the link**, compressed. A fragment is not sent to the server, so the site neither stores nor logs what visitors try. The price is a limit on the size of an uploaded document that can be shared.

**What looks like a credential is refused rather than removed.** That covers a password or key in an address, and a value that an adapter gives to a parameter with the name of a key. A silent removal would share an admin that does not work, and leave the visitor believing the secret had never been there. Credentials entered in the admin are [never stored](0004-credentials-stay-in-memory-and-with-one-origin.md), so they cannot reach a link.

Keeping trials on the site under a short name lost: it needs storage, a way to delete, and a policy for other people's documents.

## Consequences

- A trial lives in its tab and is gone when the tab closes, unless it was shared.
- A document is read by the visitor's browser, so its server has to allow the site. Otherwise the visitor uploads the file. The Worker does not fetch documents for visitors, because that would make it an open proxy.
- An uploaded file is part of the link, secrets included if it holds any. The dialog says so.
