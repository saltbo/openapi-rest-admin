# ADR 0008: Forwarding is a narrow door

- Status: accepted
- Date: 2026-12-22

## Context

A browser calls an API of another site only when that API allows it, and many internal services do not. The console's server can carry those requests. A server that sends requests on behalf of whoever asks can also be turned against the network it stands in, and it handles other people's credentials.

## Decision

**A service is forwarded only when its configuration says so**, with `forwarded: true`. There is no switch for all services, and no address outside the configuration.

**The request names its full address in a header, and the server checks it against the service.** The browser calls `/forward/<id>` with `Forward-To`. The address has to have the origin of the service's `server` and a path under it. A path that would leave it once decoded, also when encoded several times, is refused. The document and the adapter may be read at exactly their configured addresses. The address that was checked is the parsed one that is called.

Putting the address into the path of the forwarder was more usual. It lost because every proxy on the way may rewrite a path, and because access logs keep paths, along with keys in their query.

**Only headers that the admin marked are passed on.** Headers for the service carry the prefix `To-Service-`. Whatever the browser adds for the console, such as cookies, a password, or the token of an access proxy, has no prefix and stays behind. The prefixed form of a header that would change the connection or claim another origin of the request is refused. Because a page of another site cannot send `Forward-To` without permission, which the server never gives, it cannot use the forwarder either. The server adds one header of its own: `User-Agent: openapi-rest-admin`, unless the admin gives another, because some public APIs refuse a request without it.

**A redirect is not followed.** It is answered as an error, without repeating where it led.

**An answer cannot act as a page of the console.** Its headers come back under the prefix `From-Service-`, its cookies are dropped, and the browser is told to treat the body as a file in a sandbox. Otherwise a service could run a script with access to everything the console holds.

**Nothing about a forwarded request is recorded but the service, method, status, and time.** The server keeps no credentials, and its errors name the origin of a service at most.

## Consequences

- Whoever can open the console can send requests to every forwarded service. A service that trusts its network, or the address a request comes from, must not be forwarded unless access to the console is restricted.
- A service that signs people in with cookies cannot be used through forwarding.
- An API that redirects has to be configured by its final address.
- The server resolves names when it sends a request, so the administrator's DNS is trusted.
- A certificate from a private authority is trusted through Node's `NODE_EXTRA_CA_CERTS`.
