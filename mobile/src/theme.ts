export const palette = {
  primary: '#1E2A5A',
  secondary: '#14B8A6',
  accent: '#F59E0B',
  highlight: '#FB7185',
  background: '#F5F7FB',
  card: '#FFFFFF',
  text: '#1F2937',
  muted: '#6B7280',
  border: '#E5E7EB',
  success: '#22C55E',
  danger: '#EF4444',
  warning: '#F59E0B',
  info: '#3B82F6',
  roles: {
    admin: '#7C3AED',
    teacher: '#0D9488',
    student: '#2563EB'
  }
} as const;

export type Role = keyof typeof palette.roles;

export type AppTheme = {
  dark: boolean;
  colors: {
    primary: string;
    secondary: string;
    accent: string;
    highlight: string;
    background: string;
    card: string;
    text: string;
    muted: string;
    border: string;
    success: string;
    danger: string;
    warning: string;
    info: string;
    role: string;
  };
};

export function makeTheme(role: Role, dark: boolean): AppTheme {
  return {
    dark,
    colors: {
      primary: palette.primary,
      secondary: palette.secondary,
      accent: palette.accent,
      highlight: palette.highlight,
      background: dark ? '#0F172A' : palette.background,
      card: dark ? '#1E293B' : palette.card,
      text: dark ? '#E2E8F0' : palette.text,
      muted: dark ? '#94A3B8' : palette.muted,
      border: dark ? '#334155' : palette.border,
      success: palette.success,
      danger: palette.danger,
      warning: palette.warning,
      info: palette.info,
      role: palette.roles[role]
    }
  };
}
