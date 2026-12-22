import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService, type SignInTarget } from '../AuthService';

const issuer = 'https://id.example.com';
const config = { oidcIssuer: issuer, oidcClientId: 'site' };
const target: SignInTarget = { apiOrigin: 'https://api.example.com', server: { url: 'https://api.example.com', variables: {} }, returnTo: '/r/books?x=1' };
const encode = (value: object) => btoa(JSON.stringify(value)).replace(/=+$/, '');

function answerWith(token: () => Response) {
  vi.stubGlobal('fetch', vi.fn(async (url: string) =>
    String(url).includes('.well-known')
      ? Response.json({ issuer, authorization_endpoint: `${issuer}/authorize`, token_endpoint: `${issuer}/token`, jwks_uri: `${issuer}/jwks` })
      : token(),
  ));
}

function tokens() {
  const now = Math.floor(Date.now() / 1000);
  const claims = { iss: issuer, aud: 'site', sub: 'ada', iat: now, exp: now + 3600 };
  return Response.json({ access_token: 'secret-token', id_token: `${encode({ alg: 'none' })}.${encode(claims)}.`, token_type: 'Bearer', expires_in: 3600 });
}

function returnFromProvider(query = 'code=secret-code&state=s1') {
  const started = { id: 's1', data: target, created: Math.floor(Date.now() / 1000), request_type: 'si:r', code_verifier: 'v', authority: issuer, client_id: 'site', redirect_uri: `${location.origin}/auth/callback`, scope: 'openid', extraTokenParams: {}, response_mode: 'query' };
  sessionStorage.setItem('oidc.s1', JSON.stringify(started));
  history.replaceState(null, '', `/auth/callback?${query}`);
}

beforeEach(() => vi.spyOn(console, 'error').mockImplementation(() => undefined));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  sessionStorage.clear();
  localStorage.clear();
  history.replaceState(null, '', '/');
});

describe('a session', () => {
  it('belongs to the address it was started for, and lives in memory', async () => {
    answerWith(() => tokens());
    returnFromProvider();

    const auth = new AuthService(config);
    expect(location.href).toBe(`${location.origin}/auth/callback`);
    expect(auth.state.status).toBe('starting');
    await auth.start();

    expect(auth.state.status).toBe('signed-in');
    expect(auth.returnedFrom).toEqual(target);
    expect(auth.tokenFor('https://api.example.com')).toBe('secret-token');
    expect(auth.tokenFor('https://other.example.com')).toBeUndefined();
    expect({ ...sessionStorage }).toEqual({ [`openapi-rest-admin:session:${issuer}:site`]: 'https://api.example.com' });
    expect({ ...localStorage }).toEqual({});
  });

  it('ends when the person signs out', async () => {
    answerWith(() => tokens());
    returnFromProvider();
    const auth = new AuthService(config);
    await auth.start();

    await auth.signOut();

    expect(auth.state).toEqual({ status: 'signed-out' });
    expect(auth.tokenFor('https://api.example.com')).toBeUndefined();
    expect({ ...sessionStorage }).toEqual({});
  });

  it('gives no token once it has expired', async () => {
    answerWith(() => tokens());
    returnFromProvider();
    const auth = new AuthService(config);
    await auth.start();

    vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 3601_000);

    expect(auth.tokenFor('https://api.example.com')).toBeUndefined();
  });

  it('that the provider no longer knows is forgotten', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(null, { status: 503 })));
    sessionStorage.setItem(`openapi-rest-admin:session:${issuer}:site`, 'https://api.example.com');
    const auth = new AuthService(config);
    const listener = vi.fn();
    auth.subscribe(listener);

    await auth.start();

    expect(fetch).toHaveBeenCalled();
    expect(listener).toHaveBeenCalledOnce();
    expect(auth.state).toEqual({ status: 'signed-out' });
    expect({ ...sessionStorage }).toEqual({});
  });

  it('of an embedded admin is not taken over by a console of the same client', async () => {
    answerWith(() => tokens());
    sessionStorage.setItem(`openapi-rest-admin:session:${issuer}:site`, 'https://api.example.com');
    const auth = new AuthService(config, 'console');

    await auth.start();

    expect(auth.state).toEqual({ status: 'signed-out' });
    expect(fetch).not.toHaveBeenCalled();
  });

  it('is not looked for in the address of another page', async () => {
    history.replaceState(null, '', '/r/books?state=sold');
    const auth = new AuthService(config);

    await auth.start();

    expect(location.search).toBe('?state=sold');
    expect(auth.state).toEqual({ status: 'signed-out' });
  });

  it('that the provider refuses says why', async () => {
    returnFromProvider('error=access_denied&state=s1');
    const auth = new AuthService(config);

    await auth.start();

    expect(auth.state).toEqual({ status: 'signed-out', error: 'access_denied' });
    expect({ ...sessionStorage }).toEqual({});
  });

  it('is not looked for when nobody signed in, or sign-in is not configured', async () => {
    answerWith(() => tokens());
    const configured = new AuthService(config);
    const missing = new AuthService({});

    await Promise.all([configured.start(), missing.start()]);

    expect(configured.state).toEqual({ status: 'signed-out' });
    expect(missing.state).toEqual({ status: 'signed-out' });
    expect([configured.isConfigured, missing.isConfigured]).toEqual([true, false]);
    expect(fetch).not.toHaveBeenCalled();
    await expect(missing.signIn(target)).rejects.toThrow('Sign-in is not configured');
  });
});

describe('a sign-in that was not finished [spec: credentials/abandoned-sign-in-leaves-nothing]', () => {
  const HINT = `openapi-rest-admin:session:${issuer}:site`;
  const leave = (id: string, extra: object = {}) =>
    sessionStorage.setItem(`oidc.${id}`, JSON.stringify({ id, created: 1, request_type: 'si:r', code_verifier: 'v', authority: issuer, client_id: 'site', redirect_uri: location.origin, scope: 'openid', ...extra }));
  const kept = () => Object.keys(sessionStorage).sort();

  it('is forgotten when the admin opens again, and those of others are left alone', async () => {
    leave('mine');
    leave('other-client', { client_id: 'another' });
    leave('other-provider', { authority: 'https://other.example.com' });
    sessionStorage.setItem('oidc.unreadable', '{');
    sessionStorage.setItem('page', 'x');

    await new AuthService(config).start();

    expect(kept()).toEqual(['oidc.other-client', 'oidc.other-provider', 'oidc.unreadable', 'page']);
  });

  it('is forgotten when another one finishes', async () => {
    answerWith(() => tokens());
    returnFromProvider();
    leave('older');

    await new AuthService(config).start();

    await vi.waitFor(() => expect(kept()).toEqual([HINT]));
  });

  it('is forgotten when the provider does not resume a session', async () => {
    answerWith(() => tokens());
    sessionStorage.setItem(HINT, 'https://api.example.com');
    const auth = new AuthService(config);
    const { manager } = auth as unknown as { manager: { signinSilent: () => Promise<never> } };
    vi.spyOn(manager, 'signinSilent').mockImplementation(async () => {
      leave('silent');
      throw new Error('IFrame timed out without a response');
    });

    await auth.start();

    expect(kept()).toEqual([]);
    expect(auth.state).toEqual({ status: 'signed-out' });
  });

  it('is forgotten when the person goes back to the page they left', async () => {
    const auth = new AuthService(config);
    await auth.start();
    leave('left');

    window.dispatchEvent(Object.assign(new Event('pageshow'), { persisted: true }));

    await vi.waitFor(() => expect(kept()).toEqual([]));
    await auth.dispose();
  });
});

describe('a browser that blocks storage [spec: interface/without-browser-storage]', () => {
  it('leaves everyone signed out, and signing in says why', async () => {
    vi.spyOn(window, 'sessionStorage', 'get').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError');
    });
    const auth = new AuthService(config);

    await auth.start();

    expect(auth.state).toEqual({ status: 'signed-out' });
    await expect(auth.signIn(target)).rejects.toThrow('blocks the storage');
  });
});
