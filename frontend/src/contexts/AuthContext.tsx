import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { UserRole } from '../constants/enums';
import { registerUnauthorizedListener, tokenStorage } from '../services/api/client';
import {
  authService,
  type BootstrapSuperAdminPayload,
  type LoginPayload,
  type SignupSuperAdminPayload,
} from '../services/auth/authService';
import type { AuthUser } from '../types/api';

interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (payload: LoginPayload) => Promise<AuthUser>;
  signupSuperAdmin: (payload: SignupSuperAdminPayload) => Promise<AuthUser>;
  bootstrapSuperAdmin: (payload: BootstrapSuperAdminPayload) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<AuthUser | null>;
  hasRole: (...roles: UserRole[]) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    const token = tokenStorage.get();
    if (!token) {
      setUser(null);
      setIsLoading(false);
      return null;
    }

    try {
      const current = await authService.getCurrentUser();
      setUser(current);
      return current;
    } catch {
      tokenStorage.clear();
      setUser(null);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshUser();
    return registerUnauthorizedListener(() => {
      setUser(null);
    });
  }, [refreshUser]);

  const login = useCallback(async (payload: LoginPayload) => {
    const data = await authService.login(payload);
    setUser(data.user);
    return data.user;
  }, []);

  const signupSuperAdmin = useCallback(async (payload: SignupSuperAdminPayload) => {
    const data = await authService.signupSuperAdmin(payload);
    setUser(data.user);
    return data.user;
  }, []);

  const bootstrapSuperAdmin = useCallback(async (payload: BootstrapSuperAdminPayload) => {
    const data = await authService.bootstrapSuperAdmin(payload);
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    await authService.logout();
    setUser(null);
  }, []);

  const hasRole = useCallback(
    (...roles: UserRole[]) => Boolean(user && roles.includes(user.role)),
    [user]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isAuthenticated: Boolean(user),
        login,
        signupSuperAdmin,
        bootstrapSuperAdmin,
        logout,
        refreshUser,
        hasRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};
