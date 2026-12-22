import type { Page } from '@playwright/test';

const issuer = 'https://identity.example.test';
const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');

export const credentials = {
  code: 'authorization-grant-7f3a91',
  accessToken: 'access-token-c41d08',
  refreshToken: 'refresh-token-95be27',
};

export async function useIdentityProvider(page: Page, answer: 'accepts' | 'refuses') {
  await page.route('**/config.json', async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      json: { ...(await response.json()), oidcIssuer: issuer, oidcClientId: 'site' },
    });
  });

  await page.route(`${issuer}/**`, async (route) => {
    const url = new URL(route.request().url());
    const headers = { 'access-control-allow-origin': '*' };
    if (url.pathname === '/.well-known/openid-configuration') {
      return route.fulfill({
        headers,
        json: {
          issuer,
          authorization_endpoint: `${issuer}/authorize`,
          token_endpoint: `${issuer}/token`,
          end_session_endpoint: `${issuer}/logout`,
          jwks_uri: `${issuer}/jwks`,
        },
      });
    }
    if (url.pathname === '/authorize') {
      const callback = new URL(url.searchParams.get('redirect_uri')!);
      callback.searchParams.set('code', credentials.code);
      callback.searchParams.set('state', url.searchParams.get('state')!);
      return route.fulfill({
        contentType: 'text/html',
        body: `<script>location.replace(${JSON.stringify(callback.href)})</script>`,
      });
    }
    if (answer === 'refuses') {
      return route.fulfill({ status: 400, headers, json: { error: 'invalid_grant' } });
    }
    const now = Math.floor(Date.now() / 1000);
    const claims = { iss: issuer, aud: 'site', sub: 'ada', name: 'Ada Lovelace', iat: now, exp: now + 3600 };
    return route.fulfill({
      headers,
      json: {
        access_token: credentials.accessToken,
        refresh_token: credentials.refreshToken,
        id_token: `${encode({ alg: 'none' })}.${encode(claims)}.`,
        token_type: 'Bearer',
        expires_in: 3600,
      },
    });
  });
}
