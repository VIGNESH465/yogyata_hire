import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { AuthUser, UserRole } from '../types';
import { mockLogin, type LoginPayload } from '../services/mockAuthService';

const STORAGE_KEY = 'yogyata_demo_user';

interface AuthContextValue {
  user: AuthUser | null;
  isAuthenticated: boolean;
  login: (payload: LoginPayload) => Promise<AuthUser>;
  logout: () => void;
  demoSignInAs: (role: UserRole) => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function readStoredUser(): AuthUser | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as AuthUser;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(() => readStoredUser());

  useEffect(() => {
    try {
      if (user) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(user));
      } else {
        localStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      // Ignore storage quota issues in demo mode
    }
  }, [user]);

  const login = useCallback(async (payload: LoginPayload) => {
    const authenticated = await mockLogin(payload);
    setUser(authenticated);
    return authenticated;
  }, []);

  const logout = useCallback(() => {
    setUser(null);
  }, []);

  const demoSignInAs = useCallback((role: UserRole) => {
    setUser(
      role === 'recruiter'
        ? {
            id: 'rec-1',
            name: 'Priya Menon',
            email: 'priya.menon@nimbuslabs.in',
            role: 'recruiter',
            title: 'Talent Acquisition Lead',
            company: 'Nimbus Labs',
          }
        : {
            id: 'cand-1',
            name: 'Aarav Nair',
            email: 'aarav.nair@example.com',
            role: 'candidate',
            title: 'Frontend Developer Candidate',
          },
    );
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        login,
        logout,
        demoSignInAs,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
