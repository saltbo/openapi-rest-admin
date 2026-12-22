import { InMemoryWebStorage, type User, UserManager, WebStorageStateStore } from 'oidc-client-ts';
import type { ServerSelection, SessionSource } from '~/shared/api';
import { browserStorage } from '~/shared/persistence/browserStorage';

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
  returnTo: string;
  apiOrigin?: string;
  server?: ServerSelection;
}

export class StorageBlockedError extends Error {
  constructor() {
    super('The browser blocks the storage that signing in needs.');
    this.name = 'StorageBlockedError';
  }
}

export class AuthService implements SessionSource {
  private current: AuthState = { status: 'starting' };
  private readonly manager: UserManager | null;
  private readonly storage = browserStorage('sessionStorage');
  private readonly sessionHint: string;
  private readonly answeredAt: string | null;
  private readonly listeners = new Set<() => void>();
  private readonly signOutListeners = new Set<() => void>();
  private apiOrigin: string | null = null;
  private target: SignInTarget | null = null;
  private started = false;

  constructor(config: SignInConfig, belongsTo: 'api' | 'console' = 'api') {
    const { oidcIssuer, oidcClientId, oidcRedirectUri, oidcResponseType, oidcScope, oidcAudience } = config;
    const redirectUri = new URL(oidcRedirectUri || CALLBACK_PATH, window.location.origin);
    this.sessionHint = `openapi-rest-admin:${belongsTo === 'console' ? 'console-session' : 'session'}:${oidcIssuer}:${oidcClientId}`;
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
            stateStore: new WebStorageStateStore({ store: this.storage ?? new InMemoryWebStorage() }),
            ...(oidcAudience && {
              extraQueryParams: { audience: oidcAudience },
              extraTokenParams: { audience: oidcAudience },
            }),
          })
        : null;
    this.manager?.events.addUserLoaded((user) => {
      this.change({ status: 'signed-in', user });
      void this.forgetAbandonedSignIns();
    });
    this.manager?.events.addAccessTokenExpired(() => {
      this.change({ status: 'signed-out', error: SESSION_EXPIRED });
    });
    this.manager?.events.addSilentRenewError(this.forgetAbandonedSignIns);
    window.addEventListener('pageshow', this.forgetWhenReturned);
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

  get accessToken(): string | undefined {
    if (this.current.status !== 'signed-in' || this.current.user.expired) return undefined;
    return this.current.user.access_token;
  }

  tokenFor(origin: string): string | undefined {
    return this.apiOrigin === origin ? this.accessToken : undefined;
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  onSignedOut = (listener: () => void): void => {
    this.signOutListeners.add(listener);
  };

  async start(): Promise<void> {
    if (this.started) return;
    this.started = true;
    if (this.answeredAt) return this.finishSignIn(this.answeredAt);
    await this.forgetAbandonedSignIns();
    const rememberedOrigin = this.storage?.getItem(this.sessionHint);
    if (this.manager && rememberedOrigin != null) return this.resume(rememberedOrigin);
    this.change({ status: 'signed-out' });
  }

  async signIn(target: SignInTarget): Promise<void> {
    if (!this.manager) throw new Error('Sign-in is not configured. Set oidcIssuer and oidcClientId.');
    if (!this.storage) throw new StorageBlockedError();
    await this.forgetAbandonedSignIns();
    await this.manager.signinRedirect({ state: target });
  }

  async signOut(): Promise<void> {
    if (!this.manager) return;
    this.storage?.removeItem(this.sessionHint);
    this.apiOrigin = null;
    await this.manager.removeUser();
    this.change({ status: 'signed-out' });
    for (const listener of this.signOutListeners) listener();
    if (await this.manager.metadataService.getEndSessionEndpoint()) {
      await this.manager.signoutRedirect({ extraQueryParams: { client_id: this.manager.settings.client_id } });
    }
  }

  async dispose(): Promise<void> {
    window.removeEventListener('pageshow', this.forgetWhenReturned);
    this.manager?.stopSilentRenew();
    await this.manager?.removeUser();
  }

  private async finishSignIn(address: string): Promise<void> {
    try {
      const user = await this.manager!.signinCallback(address);
      if (!user) return;
      this.target = user.state as SignInTarget;
      this.apiOrigin = this.target.apiOrigin ?? null;
      this.storage?.setItem(this.sessionHint, this.apiOrigin ?? '');
      this.change({ status: 'signed-in', user });
    } catch (error) {
      console.error('Sign-in failed:', errorMessage(error));
      this.change({ status: 'signed-out', error: errorMessage(error) });
    }
  }

  private async resume(rememberedOrigin: string): Promise<void> {
    this.apiOrigin = rememberedOrigin || null;
    try {
      await this.manager!.signinSilent();
    } catch {
      this.storage?.removeItem(this.sessionHint);
      this.apiOrigin = null;
      await this.forgetAbandonedSignIns();
      this.change({ status: 'signed-out' });
    }
  }

  private forgetWhenReturned = ({ persisted }: PageTransitionEvent): void => {
    if (persisted) void this.forgetAbandonedSignIns();
  };

  private forgetAbandonedSignIns = async (): Promise<void> => {
    if (!this.manager) return;
    const { stateStore, authority, client_id: clientId } = this.manager.settings;
    for (const id of await stateStore.getAllKeys()) {
      const started = decode(await stateStore.get(id));
      if (started?.authority === authority && started.client_id === clientId) await stateStore.remove(id);
    }
  };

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

function decode(stored: string | null): { authority?: unknown; client_id?: unknown } | null {
  try {
    return JSON.parse(stored ?? 'null');
  } catch {
    return null;
  }
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
