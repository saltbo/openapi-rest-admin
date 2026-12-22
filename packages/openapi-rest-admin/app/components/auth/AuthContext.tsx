import { createContext, type ReactNode, useContext, useEffect, useSyncExternalStore } from 'react';
import type { AuthService, AuthState } from '../../lib/auth/authService';

const AuthContext = createContext<AuthService | null>(null);

export function AuthProvider({ service, children }: { service: AuthService; children: ReactNode }) {
  useEffect(() => void service.start(), [service]);
  return <AuthContext.Provider value={service}>{children}</AuthContext.Provider>;
}

export function useAuth(): { auth: AuthService; state: AuthState } {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error('useAuth must be used within an AuthProvider');
  return { auth, state: useSyncExternalStore(auth.subscribe, () => auth.state) };
}
