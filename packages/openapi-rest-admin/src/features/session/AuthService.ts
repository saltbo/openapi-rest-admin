import { InMemoryWebStorage, type User, UserManager, WebStorageStateStore } from 'oidc-client-ts';
import type { ServerSelection, SessionSource } from '~/shared/api';

export const CALLBACK_PATH = '/auth/callback';
export const SESSION_EXPIRED = 'Session expired';

export interface SignInConfig {
  oidcIssuer?: string;
  oidcClientId?: string;
  oidcRedirectUri?: string;
  oidcResponseType?: string;
  oidcScope?: string;
  oidcAudience?: string;
}

export type AuthState =
  | { status: 'starting' }
  | { status: 'signed-out'; error?: string }
  | { status: 'signed-in'; user: User };

export interface SignInTarget {
  apiOrigin: string;
  server: ServerSelection;
  returnTo: string;
}

export class AuthService implements SessionSource {
  private current: AuthState = { status: 'starting' };
  private readonly manager: UserManager | null;
  private readonly sessionHint: string;
  private readonly answeredAt: string | null;
  private readonly listeners = new Set<() => void>();
  private apiOrigin: string | null = null;
  private target: SignInTarget | null = null;
  private started = false;

  constructor(config: SignInConfig) {
    const { oidcIssuer, oidcClientId, oidcRedirectUri, oidcResponseType, oidcScope, oidcAudience } = config;
    const redirectUri = new URL(oidcRedirectUri || CALLBACK_PATH, window.location.origin);
    this.sessionHint = `openapi-rest-admin:session:${oidcIssuer}:${oidcClientId}`;
    this.answeredAt = oidcIssuer && oidcClientId ? takeAnswerFromAddress(redirectUri) : null;
    this.manager =
      oidcIssuer && oidcClientId
        ? new UserManager({
            authority: oidcIssuer,
            client_id: oidcClientId,
            redirect_uri: redirectUri.href,
            response_type: oidcResponseType || 'code',
            scope: oidcScope || 'openid profile email offline_access',
            automaticSilentRenew: true,
            userStore: new WebStorageStateStore({ store: new InMemoryWebStorage() }),
            stateStore: new WebStorageStateStore({ store: window.sessionStorage }),
            ...(oidcAudience && {
              extraQueryParams: { audience: oidcAudience },
              extraTokenParams: { audience: oidcAudience },
            }),
          })
        : null;
    this.manager?.events.addUserLoaded((user) => this.change({ status: 'signed-in', user }));
    this.manager?.events.addAccessTokenExpired(() => {
      this.change({ status: 'signed-out', error: SESSION_EXPIRED });
    });
  }

  get isConfigured(): boolean {
    return this.manager !== null;
  }

  get state(): AuthState {
    return this.current;
  }

  get returnedFrom(): SignInTarget | null {
    return this.target;
  }

  tokenFor(origin: string): string | undefined {
    if (this.current.status !== 'signed-in' || this.apiOrigin !== origin || this.current.user.expired) return undefined;
    return this.current.user.access_token;
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  async start(): Promise<void> {
    if (this.started) return;
    this.started = true;
    if (this.answeredAt) return this.finishSignIn(this.answeredAt);
    const rememberedOrigin = window.sessionStorage.getItem(this.sessionHint);
    if (this.manager && rememberedOrigin) return this.resume(rememberedOrigin);
    this.change({ status: 'signed-out' });
  }

  async signIn(target: SignInTarget): Promise<void> {
    if (!this.manager) throw new Error('Sign-in is not configured. Set oidcIssuer and oidcClientId.');
    await this.manager.signinRedirect({ state: target });
  }

  async signOut(): Promise<void> {
    if (!this.manager) return;
    window.sessionStorage.removeItem(this.sessionHint);
    this.apiOrigin = null;
    await this.manager.removeUser();
    this.change({ status: 'signed-out' });
    if (await this.manager.metadataService.getEndSessionEndpoint()) {
      await this.manager.signoutRedirect({ extraQueryParams: { client_id: this.manager.settings.client_id } });
    }
  }

  async dispose(): Promise<void> {
    this.manager?.stopSilentRenew();
    await this.manager?.removeUser();
  }

  private async finishSignIn(address: string): Promise<void> {
    try {
      const user = await this.manager!.signinCallback(address);
      if (!user) return;
      this.target = user.state as SignInTarget;
      this.apiOrigin = this.target.apiOrigin;
      window.sessionStorage.setItem(this.sessionHint, this.apiOrigin);
      this.change({ status: 'signed-in', user });
    } catch (error) {
      console.error('Sign-in failed:', errorMessage(error));
      this.change({ status: 'signed-out', error: errorMessage(error) });
    }
  }

  private async resume(apiOrigin: string): Promise<void> {
    this.apiOrigin = apiOrigin;
    try {
      await this.manager!.signinSilent();
    } catch {
      window.sessionStorage.removeItem(this.sessionHint);
      this.apiOrigin = null;
      this.change({ status: 'signed-out' });
    }
  }

  private change(state: AuthState): void {
    this.current = state;
    for (const listener of this.listeners) listener();
  }
}

function takeAnswerFromAddress(redirectUri: URL): string | null {
  const { href, pathname, searchParams } = new URL(window.location.href);
  if (pathname !== redirectUri.pathname || !searchParams.has('state')) return null;
  window.history.replaceState(null, '', pathname);
  return href;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
