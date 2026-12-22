export const AUTH_PATHS = {
  CALLBACK: '/auth/callback',
} as const;

export const AUTH_ERROR_MESSAGES = {
  SERVICE_NOT_INITIALIZED: 'Sign-in is not configured. Set oidcIssuer and oidcClientId.',
  SERVER_NOT_CHOSEN: 'Choose a server before signing in.',
  SESSION_EXPIRED: 'Session expired',
} as const;
