import { createContext, useCallback, useContext, useEffect, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { adminApi, type AdminUser } from './api';

interface AuthState {
  user: AdminUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthState>(null!);

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { data, isLoading } = useQuery({
    queryKey: ['auth', 'me'],
    queryFn: () => adminApi.get<AdminUser | null>('/auth/session').catch(() => null),
    staleTime: 5 * 60_000,
  });

  // Any 401 from the API → clear cached data and return to the sign-in page.
  useEffect(() => {
    const onUnauthorized = () => {
      qc.setQueryData(['auth', 'me'], null);
      qc.removeQueries({ predicate: (q) => q.queryKey[0] !== 'auth' });
      navigate('/admin/login', { replace: true });
    };
    window.addEventListener('ght-admin-unauthorized', onUnauthorized);
    return () => window.removeEventListener('ght-admin-unauthorized', onUnauthorized);
  }, [qc, navigate]);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await adminApi.post<AdminUser>('/auth/login', { email, password });
      qc.setQueryData(['auth', 'me'], res.data);
    },
    [qc],
  );

  const logout = useCallback(async () => {
    await adminApi.post('/auth/logout').catch(() => undefined);
    qc.clear();
    qc.setQueryData(['auth', 'me'], null);
    navigate('/admin/login', { replace: true });
  }, [qc, navigate]);

  return <AuthContext.Provider value={{ user: data ?? null, loading: isLoading, login, logout }}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthContext);
