import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../providers/ThemeProvider';

export function SchoolBrand({ compact = false }: { compact?: boolean }) {
  const { theme } = useTheme();

  return (
    <View style={compact ? styles.compactWrap : styles.wrap}>
      <View style={[styles.logoShield, { borderColor: '#D4AF37', backgroundColor: theme.colors.primary }]}>
        <View style={styles.sun} />
        <View style={styles.rays} />
        <Text style={styles.shieldText}>G.S.S</Text>
      </View>
      <Text style={[styles.schoolName, { color: theme.colors.primary }]}>GSS</Text>
      <Text style={[styles.motto, { color: theme.colors.primary }]}>EDUCATION IS THE KEY</Text>
      {!compact ? <Text style={[styles.subtitle, { color: theme.colors.muted }]}>School Management</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: 8, marginBottom: 8 },
  compactWrap: { alignItems: 'center', gap: 4 },
  logoShield: {
    width: 112,
    height: 112,
    borderRadius: 24,
    borderWidth: 4,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6
  },
  sun: {
    position: 'absolute',
    top: 12,
    right: 22,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#F9D56E',
    borderWidth: 2,
    borderColor: '#FFF2B2'
  },
  rays: {
    position: 'absolute',
    top: 10,
    right: 17,
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: '#F9D56E'
  },
  shieldText: {
    color: '#F9D56E',
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: 1,
    textAlign: 'center'
  },
  schoolName: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: 5,
    textAlign: 'center'
  },
  motto: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.2,
    textAlign: 'center'
  },
  subtitle: {
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center'
  }
});
