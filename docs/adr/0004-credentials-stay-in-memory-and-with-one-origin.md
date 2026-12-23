# ADR 0004: Credentials stay in memory and with one origin

- Status: accepted
- Date: 2026-12-22

## Context

The admin runs in a browser and calls APIs with the credentials of the person using it. Anything in browser storage can be read by every script of the page, now and later. A response can also name another address, in a redirect, in the link to the next page, or in a cursor that is an address, and a credential sent there is lost.

## Decision

**A credential lives in the memory of one connection.** A connection is one opened document with its chosen server. It is not a global, so several services in one page do not share credentials. A reload forgets what was entered.

**A credential belongs to the origin it was entered for.** Every request looks up credentials by the origin it is about to go to, whatever made it go there. A signed-in session of an embedded admin belongs to the origin of the server that was chosen when the sign-in started. The next page is opened only under the address of the API itself.

**In a console, the configuration says where a credential may go.** Each service has its own connection and one configured address, and a request to an address that is not under it is not sent, whatever the document, an adapter, a link in a response, or a hook names. What a person enters belongs to that service. The console has one sign-in, and its token goes to the configured address of the services that declare `auth: oidc` and to no other. Those services receive the same token, so they have to trust one another. A token for each service would avoid that, and lost because providers differ in how they give one, and many do not.

**An adapter holds no credential.** It can be a file that everyone can read, and it applies to everyone who opens the admin. The fixed headers that it can give to requests are therefore refused when their name is that of a credential: one that the document declares as a key, `Cookie`, or one that names authentication or a secret. A name does not prove what a value is, so this catches a mistake and not an author who hides one. These headers do not make a request one that carries credentials.

**A request that carries credentials does not follow redirects.** Browsers drop `Authorization` when a redirect leaves the origin but keep other headers, such as an API key, and do not let a page see where a redirect leads. The admin reports the redirect instead, also when it would have stayed on the origin.

**Code of the page that embeds the admin is held to the same rules.** The [hook for requests](../ADAPTERS.md#credentials-in-hooks) sees the final request, credentials included, because signing needs it. What it returns is checked once more before it is sent: a request made with credentials has to stay on its origin, and is set back to not following redirects. A request for another origin is refused instead of stripped of its credentials, because the code may have put them anywhere in it.

**A reload resumes a sign-in through the identity provider**, with a request in a hidden frame that asks for no interaction. The frame returns to the same address as the sign-in, so the provider needs no further registration. When the provider cannot be framed, or the browser withholds its cookies, the person signs in again. A session renews its token before it ends in the same way, or with a refresh token when the provider gave one, which is kept in memory too.

`sessionStorage` holds two things that are not credentials. While a sign-in is under way it holds the state and PKCE verifier that have to survive the trip to the provider, and they are removed on return. Those of an attempt that was abandoned or not answered are removed when the admin opens again, when another sign-in starts or finishes, and when a person comes back to the page. While a session exists it holds the origin the session belongs to, so that only a tab that was signed in asks the provider after a reload.

A popup sign-in would keep even the verifier in memory. It lost because browsers block popups, and a verifier is worth nothing without the code that the provider sends back once.

## Consequences

- An API that redirects within its own origin has to be described by its final addresses.
- A key that the document or an adapter declares as a query parameter is part of the request's address, which the API's access log and the browser's developer tools show. It never reaches the page's own address.
- Signing out sends no ID token to the provider, because it would show in the address bar, so a provider may ask the person to confirm.
- Client certificates are not covered. Signing a request is left to the hooks.
- When the browser blocks `sessionStorage`, the admin works and signing in says why it cannot.
- A hook cannot send requests that carry credentials through a proxy at another origin. Such a proxy has to be a server of the document.
- A page can also replace `fetch`. What it supplies carries the credentials and has to respect the request's `redirect`, because nothing checks a request after it.
