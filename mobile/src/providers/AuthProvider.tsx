import { createContext, PropsWithChildren, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { z } from 'zod';
import { api, clearSession, readSession, saveSession, setUnauthorizedHandler } from '../lib/api';
import { Role } from '../theme';

const roleSchema = z.enum(['admin', 'teacher', 'student']);
const loginResponseSchema = z.object({
  success: z.literal(true),
  data: z.object({
    token: z.string().min(1),
    user: z.object({
      id: z.union([z.string(), z.number()]),
      role: roleSchema,
      email: z.string().email().optional(),
      fullName: z.string().optional(),
      name: z.string().optional()
    })
  })
});

export type UserSession = {
  id: string;
  role: Role;
  email: string;
  name: string;
  token: string;
};

export type RegistrationCredentials =
  | { role: 'student'; admissionNo: string; dateOfBirth: string }
  | { role: 'teacher'; staffNo: string }
  | { role: 'admin' };

type AuthContextValue = {
  session: UserSession | null;
  isRestoring: boolean;
  login: (email: string, password: string) => Promise<UserSession>;
  register: (fullName: string, email: string, password: string, credentials: RegistrationCredentials) => Promise<void>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

function isUserSession(value: unknown): value is UserSession {
  const parsed = z.object({
    id: z.string(),
    role: roleSchema,
    email: z.string(),
    name: z.string(),
    token: z.string().min(1)
  }).safeParse(value);
  return parsed.success;
}

export function AuthProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<UserSession | null>(null);
  const [isRestoring, setIsRestoring] = useState(true);

  useEffect(() => {
    let active = true;

    async function restore() {
      try {
        const serialized = await readSession();
        if (serialized) {
          const value: unknown = JSON.parse(serialized);
          if (!isUserSession(value)) {
            await clearSession();
            throw new Error('Saved session is invalid. Please sign in again.');
          }
          if (active) {
            setSession(value);
          }
        }
      } catch (error) {
        console.error('Unable to restore saved sign-in session.', error);
        if (active) {
          await clearSession();
        }
      } finally {
        if (active) {
          setIsRestoring(false);
        }
      }
    }

    void restore();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => setSession(null));
    return () => setUnauthorizedHandler(null);
  }, []);

  const persistSession = useCallback((user: { id: string|number; role: Role; email?: string; fullName?: string; name?: string }, token: string) => {
    const nextSession: UserSession = {
      id: String(user.id),
      role: user.role,
      email: user.email || 'school-member@school.edu',
      name: user.fullName || user.name || 'School member',
      token
    };

    return nextSession;
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const response = await api.post('/api/auth/login', { email: email.trim(), password });
    const parsed = loginResponseSchema.safeParse(response.data);
    if (!parsed.success) {
      throw new Error('The server returned an unexpected sign-in response.');
    }

    const user = parsed.data.data.user;
    const nextSession = persistSession(user, parsed.data.data.token);
    await saveSession(JSON.stringify(nextSession));
    setSession(nextSession);
    return nextSession;
  }, [persistSession]);

  const register = useCallback(async (fullName: string, email: string, password: string, credentials: RegistrationCredentials) => {
    const response = await api.post('/api/auth/register', {
      fullName,
      email: email.trim(),
      password,
      ...credentials
    });
    const parsed = loginResponseSchema.safeParse(response.data);
    if (!parsed.success) {
      throw new Error('The server returned an unexpected registration response.');
    }
  }, []);

  const logout = useCallback(async () => {
    let logoutError: unknown;
    try {
      await api.post('/api/auth/logout');
    } catch (error) {
      logoutError = error;
    } finally {
      await clearSession();
      setSession(null);
    }
    if (logoutError) {
      throw logoutError;
    }
  }, []);

  const value = useMemo(() => ({ session, isRestoring, login, register, logout }), [isRestoring, login, logout, register, session]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside AuthProvider.');
  }
  return context;
}
