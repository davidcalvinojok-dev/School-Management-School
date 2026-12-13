import Ionicons from '@expo/vector-icons/Ionicons';
import { useNetInfo } from '@react-native-community/netinfo';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../providers/ThemeProvider';

export function NetworkBanner() {
  const { isConnected } = useNetInfo();
  const { theme } = useTheme();
  if (isConnected !== false) {
    return null;
  }
  return (
    <View style={[styles.banner, { backgroundColor: theme.colors.warning }]}>
      <Ionicons name="cloud-offline-outline" size={16} color="#1F2937" />
      <Text style={styles.text}>You’re offline. Updates will appear when you reconnect.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, padding: 9 },
  text: { color: '#1F2937', fontSize: 12, fontFamily: 'Inter_600SemiBold' }
});
