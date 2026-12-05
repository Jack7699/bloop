import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, setSessionToken } from '../lib/api';
import type { AuthUser, CommentPolicy, PlatformSettings, ThemeMode } from '../types/bloop';

const DEFAULT_PLATFORM: PlatformSettings = {
  platformName: 'BLOOP',
  logoText: 'BLOOP',
  logoUrl: null,
  defaultTheme: 'light',
  allowRegistration: true,
  requirePrivateByDefault: false,
  videoDiscoveryEnabled: true,
};

interface AuthContextValue {
  user: AuthUser | null;
  theme: ThemeMode;
  unreadCount: number;
  platform: PlatformSettings;
  setTheme: (theme: ThemeMode) => void;
  setPlatform: (settings: PlatformSettings) => void;
  refreshPlatform: () => Promise<void>;
  login: (identifier: string, password: string) => Promise<void>;
  register: (payload: {
    username: string;
    email: string;
    displayName: string;
    password: string;
  }) => Promise<void>;
  loginDemo: () => Promise<void>;
  logout: () => void;
  refreshUser: () => Promise<void>;
  refreshUnreadCount: () => Promise<void>;
  updateSettings: (payload: {
    displayName?: string;
    bio?: string;
    location?: string;
    website?: string;
    avatarUrl?: string | null;
    isPrivate?: boolean;
    hideLikes?: boolean;
    commentPolicy?: CommentPolicy;
    theme?: ThemeMode;
  }) => Promise<AuthUser>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [theme, setThemeState] = useState<ThemeMode>('light');
  const [unreadCount, setUnreadCount] = useState(0);
  const [platform, setPlatformState] = useState<PlatformSettings>(DEFAULT_PLATFORM);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  const refreshPlatform = useCallback(async () => {
    try {
      const res = await api.getPlatformSettings();
      setPlatformState(res.settings);
      document.title = `${res.settings.platformName} — Monochrome Social Photography`;
    } catch {
      // Keep defaults
    }
  }, []);

  useEffect(() => {
    void refreshPlatform();
  }, [refreshPlatform]);

  const setPlatform = useCallback((settings: PlatformSettings) => {
    setPlatformState(settings);
    document.title = `${settings.platformName} — Monochrome Social Photography`;
  }, []);

  const refreshUnreadCount = useCallback(async () => {
    if (!user) {
      setUnreadCount(0);
      return;
    }
    try {
      const res = await api.getNotifications();
      setUnreadCount(res.unreadCount);
    } catch {
      // Ignore transient unread badge fetch errors
    }
  }, [user]);

  useEffect(() => {
    if (user) {
      void refreshUnreadCount();
    }
  }, [user, refreshUnreadCount]);

  const setTheme = useCallback(
    (nextTheme: ThemeMode) => {
      setThemeState(nextTheme);
      if (user) {
        void api.updateSettings({ theme: nextTheme }).then((res) => setUser(res.user)).catch(() => {});
      }
    },
    [user]
  );

  const login = useCallback(async (identifier: string, password: string) => {
    const res = await api.login({ identifier, password });
    setSessionToken(res.token);
    setUser(res.user);
    setThemeState(res.user.theme);
  }, []);

  const register = useCallback(
    async (payload: { username: string; email: string; displayName: string; password: string }) => {
      const res = await api.register(payload);
      setSessionToken(res.token);
      setUser(res.user);
      setThemeState(res.user.theme);
    },
    []
  );

  const loginDemo = useCallback(async () => {
    const res = await api.loginDemo();
    setSessionToken(res.token);
    setUser(res.user);
    setThemeState(res.user.theme);
  }, []);

  const logout = useCallback(() => {
    setSessionToken(null);
    setUser(null);
    setUnreadCount(0);
  }, []);

  const refreshUser = useCallback(async () => {
    const res = await api.me();
    setUser(res.user);
    setThemeState(res.user.theme);
  }, []);

  const updateSettings = useCallback(
    async (payload: Parameters<typeof api.updateSettings>[0]) => {
      const res = await api.updateSettings(payload);
      setUser(res.user);
      if (payload.theme) {
        setThemeState(payload.theme);
      }
      return res.user;
    },
    []
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        theme,
        unreadCount,
        platform,
        setTheme,
        setPlatform,
        refreshPlatform,
        login,
        register,
        loginDemo,
        logout,
        refreshUser,
        refreshUnreadCount,
        updateSettings,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
