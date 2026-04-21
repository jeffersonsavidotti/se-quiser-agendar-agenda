'use client';

import { createContext, useContext, useCallback, useEffect, useState, ReactNode } from 'react';
import { User } from 'firebase/auth';
import {
  onAuthChange,
  getUserProfile,
  completeGoogleRedirectSignIn,
  UserProfile,
} from '@/lib/auth/authService';
import { solicitarPermissaoNotificacao } from '@/lib/notifications/messaging';

interface AuthContextType {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  tenantId: string | null;
  role: string | null;
  /** Recarrega o perfil no Firestore (ex.: após onboarding). */
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  profile: null,
  loading: true,
  tenantId: null,
  role: null,
  refreshProfile: async () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [roleClaim, setRoleClaim] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    void completeGoogleRedirectSignIn().catch(() => {});

    // Registro do Service Worker (PWA)
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js').then(reg => {
          console.log('SW registrado (PWA)');
        });
      });
    }

    const unsubscribe = onAuthChange(async (firebaseUser) => {
      if (cancelled) return;
      setUser(firebaseUser);
      if (firebaseUser) {
        // Solicita permissão de push ao logar
        solicitarPermissaoNotificacao(firebaseUser.uid);
        
        try {
          const [userProfile, idTokenResult] = await Promise.all([
            getUserProfile(firebaseUser.uid),
            firebaseUser.getIdTokenResult(true) // Force refresh for latest claims
          ]);
          
          if (!cancelled) {
            setProfile(userProfile);
            setRoleClaim((idTokenResult.claims.role as string) || userProfile?.papel || null);
          }
        } catch (err) {
          console.error('Erro ao carregar perfil/claims:', err);
        }
      } else {
        setProfile(null);
        setRoleClaim(null);
      }
      if (!cancelled) setLoading(false);
    });
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!user) {
      setProfile(null);
      setRoleClaim(null);
      return;
    }
    const [userProfile, idTokenResult] = await Promise.all([
      getUserProfile(user.uid),
      user.getIdTokenResult(true)
    ]);
    setProfile(userProfile);
    setRoleClaim((idTokenResult.claims.role as string) || userProfile?.papel || null);
  }, [user]);

  const tenantId = profile?.tenantId ?? null;
  const role = roleClaim;

  return (
    <AuthContext.Provider value={{ user, profile, loading, tenantId, role, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
