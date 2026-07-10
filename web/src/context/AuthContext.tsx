import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { get, post, setTokens, getRefreshToken } from '../api/client';

export interface User {
  id: string;
  email: string;
  name: string;
  role: string;
}

interface AuthState {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthState>(null!);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    get('/auth/me')
      .then((d) => setUser(d.user))
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const d = await post('/auth/login', { email, password });
    setTokens(d.accessToken, d.refreshToken);
    setUser(d.user);
  }, []);

  const register = useCallback(async (name: string, email: string, password: string) => {
    const d = await post('/auth/register', { name, email, password });
    setTokens(d.accessToken, d.refreshToken);
    setUser(d.user);
  }, []);

  const logout = useCallback(async () => {
    try {
      await post('/auth/logout', { refreshToken: getRefreshToken() });
    } catch {
      /* best-effort */
    }
    setTokens(null, null);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}
