import type { ConsoleConfig } from 'openapi-rest-admin';

export function securityPolicyOf({ oidc, services }: ConsoleConfig): string {
  const provider = oidc ? originsOf([oidc.issuer, ...(oidc.origins ?? [])]) : [];
  const apis = originsOf(services.filter(({ forwarded }) => !forwarded).flatMap(({ openapiDocUrl, server, adapter }) => [openapiDocUrl, server, adapter]));
  return [
    "default-src 'none'",
    "script-src 'self' 'unsafe-eval'",
    "style-src 'self'",
    "img-src 'self' data:",
    `connect-src ${["'self'", ...new Set([...apis, ...provider])].join(' ')}`,
    `frame-src ${["'self'", ...provider].join(' ')}`,
    "frame-ancestors 'self'",
    "base-uri 'none'",
    "form-action 'none'",
  ].join('; ');
}

function originsOf(addresses: unknown[]): string[] {
  return addresses.filter((address) => typeof address === 'string' && URL.canParse(address)).map((address) => new URL(address as string).origin);
}
