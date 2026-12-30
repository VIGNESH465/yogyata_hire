import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { AuthUser } from '../types';
import type { UserResponse } from '../types/api';
import { clearAuthTokens, getAccessToken, setSessionExpiredHandler } from '../services/api';
import { authService } from '../services/authService';

interface LoginPayload {
  email: string;
  password: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (payload: LoginPayload) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<AuthUser | null>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function mapBackendUser(u: UserResponse): AuthUser {
  return {
    id: u.id,
    name: u.full_name,
    email: u.email,
    role: u.role,
    title:
      u.role === 'admin'
        ? 'Platform Administrator'
        : u.role === 'recruiter'
          ? u.recruiter_profile?.job_title || 'Recruiter'
          : u.candidate_profile?.headline || 'Candidate',
    company: u.recruiter_profile?.company_name,
    accountStatus: u.account_status,
    approvalStatus: u.approval_status,
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    setSessionExpiredHandler(() => {
      setUser(null);
    });
    return () => setSessionExpiredHandler(null);
  }, []);

  const refreshUser = useCallback(async (): Promise<AuthUser | null> => {
    const token = getAccessToken();
    if (!token) {
      setUser(null);
      return null;
    }
    try {
      const me = await authService.getMe();
      const mapped = mapBackendUser(me);
      setUser(mapped);
      return mapped;
    } catch {
      clearAuthTokens();
      setUser(null);
      return null;
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      await refreshUser();
      if (active) setIsLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [refreshUser]);

  const login = useCallback(async (payload: LoginPayload): Promise<AuthUser> => {
    const res = await authService.login(payload.email, payload.password);
    const mapped = mapBackendUser(res.user);
    setUser(mapped);
    return mapped;
  }, []);

  const logout = useCallback(async () => {
    await authService.logout();
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        isLoading,
        login,
        logout,
        refreshUser,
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
