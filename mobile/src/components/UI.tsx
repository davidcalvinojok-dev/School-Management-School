import Ionicons from '@expo/vector-icons/Ionicons';
import { PropsWithChildren, ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View
} from 'react-native';
import { useTheme } from '../providers/ThemeProvider';

export function Screen({ children, refreshing, onRefresh }: PropsWithChildren<{
  refreshing?: boolean;
  onRefresh?: () => void;
}>) {
  const { theme } = useTheme();
  return (
    <ScrollView
      style={{ backgroundColor: theme.colors.background }}
      contentContainerStyle={styles.screen}
      refreshControl={onRefresh ? (
        <RefreshControl refreshing={Boolean(refreshing)} onRefresh={onRefresh} tintColor={theme.colors.primary} />
      ) : undefined}
    >
      {children}
    </ScrollView>
  );
}

export function PageHeader({ eyebrow, title, subtitle, accessory }: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  accessory?: ReactNode;
}) {
  const { theme } = useTheme();
  return (
    <View style={styles.pageHeader}>
      <View style={styles.headerText}>
        {eyebrow ? <Text style={[styles.eyebrow, { color: theme.colors.role }]}>{eyebrow}</Text> : null}
        <Text style={[styles.title, { color: theme.colors.text }]}>{title}</Text>
        {subtitle ? <Text style={[styles.subtitle, { color: theme.colors.muted }]}>{subtitle}</Text> : null}
      </View>
      {accessory}
    </View>
  );
}

export function Surface({ children, style }: PropsWithChildren<{ style?: object }>) {
  const { theme } = useTheme();
  return (
    <View style={[styles.surface, { backgroundColor: theme.colors.card, borderColor: theme.colors.border }, style]}>
      {children}
    </View>
  );
}

export function Label({ children }: PropsWithChildren) {
  const { theme } = useTheme();
  return <Text style={[styles.label, { color: theme.colors.muted }]}>{children}</Text>;
}

export function ActionButton({ title, onPress, icon, variant = 'primary', disabled = false }: {
  title: string;
  onPress: () => void;
  icon?: keyof typeof Ionicons.glyphMap;
  variant?: 'primary' | 'quiet';
  disabled?: boolean;
}) {
  const { theme } = useTheme();
  const primary = variant === 'primary';
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: primary ? theme.colors.primary : theme.colors.card,
          borderColor: theme.colors.border,
          opacity: disabled ? 0.55 : pressed ? 0.8 : 1
        }
      ]}
    >
      {icon ? <Ionicons name={icon} size={17} color={primary ? '#FFFFFF' : theme.colors.text} /> : null}
      <Text style={[styles.buttonText, { color: primary ? '#FFFFFF' : theme.colors.text }]}>{title}</Text>
    </Pressable>
  );
}

export function EmptyState({ title, message, icon = 'file-tray-outline' }: {
  title: string;
  message: string;
  icon?: keyof typeof Ionicons.glyphMap;
}) {
  const { theme } = useTheme();
  return (
    <Surface style={styles.empty}>
      <View style={[styles.emptyIcon, { backgroundColor: theme.dark ? '#263449' : '#EEF2FF' }]}>
        <Ionicons name={icon} size={22} color={theme.colors.primary} />
      </View>
      <Text style={[styles.emptyTitle, { color: theme.colors.text }]}>{title}</Text>
      <Text style={[styles.emptyMessage, { color: theme.colors.muted }]}>{message}</Text>
    </Surface>
  );
}

export function LoadingState() {
  const { theme } = useTheme();
  return (
    <View style={styles.loading}>
      <ActivityIndicator color={theme.colors.primary} />
      <Text style={{ color: theme.colors.muted, marginTop: 10 }}>Loading your school information…</Text>
    </View>
  );
}

export function ErrorState({ message, retry }: { message: string; retry: () => void }) {
  const { theme } = useTheme();
  return (
    <Surface style={styles.error}>
      <Ionicons name="alert-circle-outline" size={24} color={theme.colors.danger} />
      <Text style={[styles.errorTitle, { color: theme.colors.text }]}>Could not load this screen</Text>
      <Text style={[styles.emptyMessage, { color: theme.colors.muted }]}>{message}</Text>
      <ActionButton title="Try again" icon="refresh-outline" variant="quiet" onPress={retry} />
    </Surface>
  );
}

const styles = StyleSheet.create({
  screen: { padding: 20, paddingBottom: 32, gap: 18 },
  pageHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  headerText: { flex: 1, gap: 4 },
  eyebrow: { fontFamily: 'Inter_600SemiBold', fontSize: 11, letterSpacing: 1, textTransform: 'uppercase' },
  title: { fontFamily: 'Poppins_700Bold', fontSize: 25, lineHeight: 32 },
  subtitle: { fontFamily: 'Inter_400Regular', fontSize: 14, lineHeight: 20 },
  surface: { borderWidth: 1, borderRadius: 16, padding: 16, gap: 12 },
  label: { fontFamily: 'Inter_500Medium', fontSize: 13 },
  button: {
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1
  },
  buttonText: { fontFamily: 'Inter_600SemiBold', fontSize: 14 },
  empty: { alignItems: 'center', paddingVertical: 26, paddingHorizontal: 20 },
  emptyIcon: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { fontFamily: 'Poppins_600SemiBold', fontSize: 16, textAlign: 'center' },
  emptyMessage: { fontFamily: 'Inter_400Regular', fontSize: 13, lineHeight: 20, textAlign: 'center' },
  loading: { alignItems: 'center', paddingVertical: 40 },
  error: { alignItems: 'center', paddingVertical: 22 },
  errorTitle: { fontFamily: 'Poppins_600SemiBold', fontSize: 16 }
});
