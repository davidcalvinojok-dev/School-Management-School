import { createContext, PropsWithChildren, useContext, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';
import { AppTheme, makeTheme } from '../theme';
import { useAuth } from './AuthProvider';

type ThemeContextValue = {
  theme: AppTheme;
  toggleTheme: () => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: PropsWithChildren) {
  const { session } = useAuth();
  const systemScheme = useColorScheme();
  const [darkOverride, setDarkOverride] = useState<boolean | null>(null);
  const dark = darkOverride ?? systemScheme === 'dark';
  const role = session?.role ?? 'student';

  const value = useMemo(() => ({
    theme: makeTheme(role, dark),
    toggleTheme: () => setDarkOverride((current) => !(current ?? dark))
  }), [dark, role]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used inside ThemeProvider.');
  }
  return context;
}
