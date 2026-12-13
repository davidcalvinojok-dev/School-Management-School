import Ionicons from '@expo/vector-icons/Ionicons';
import { Redirect, Tabs, router } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import { ActivityIndicator, Alert, Platform, Pressable, View } from 'react-native';
import { NetworkBanner } from '../../components/NetworkBanner';
import { useAuth } from '../../providers/AuthProvider';
import { useTheme } from '../../providers/ThemeProvider';
import { Role } from '../../theme';

type TabName = 'home' | 'overview' | 'attendance' | 'timetable' | 'results' | 'fees' | 'marks' | 'notices' | 'lookup' | 'enrolment';
type TabConfig = { name: TabName; title: string; icon: keyof typeof Ionicons.glyphMap };

const tabMap: Record<Role, TabConfig[]> = {
  teacher: [
    { name: 'home', title: 'Today', icon: 'sunny-outline' },
    { name: 'attendance', title: 'Attendance', icon: 'checkmark-done-outline' },
    { name: 'marks', title: 'Marks', icon: 'create-outline' },
    { name: 'timetable', title: 'Timetable', icon: 'calendar-outline' },
    { name: 'notices', title: 'Notices', icon: 'megaphone-outline' }
  ],
  student: [
    { name: 'home', title: 'Home', icon: 'home-outline' },
    { name: 'timetable', title: 'Timetable', icon: 'calendar-outline' },
    { name: 'results', title: 'Results', icon: 'ribbon-outline' },
    { name: 'fees', title: 'Fees', icon: 'wallet-outline' },
    { name: 'attendance', title: 'Attendance', icon: 'checkmark-done-outline' },
    { name: 'enrolment', title: 'Enrollment', icon: 'school-outline' },
    { name: 'notices', title: 'Notices', icon: 'megaphone-outline' }
  ],
  admin: [
    { name: 'home', title: 'Teaching', icon: 'sunny-outline' },
    { name: 'attendance', title: 'Attendance', icon: 'checkmark-done-outline' },
    { name: 'marks', title: 'Marks', icon: 'create-outline' },
    { name: 'timetable', title: 'Timetable', icon: 'calendar-outline' },
    { name: 'overview', title: 'Overview', icon: 'grid-outline' },
    { name: 'notices', title: 'Notices', icon: 'megaphone-outline' },
    { name: 'lookup', title: 'Lookup', icon: 'search-outline' }
  ]
};

export default function AppTabs() {
  const { session, isRestoring, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const mutation = useMutation({
    mutationFn: logout,
    onError: () => Alert.alert(
      'Signed out',
      'Your session was cleared on this device, but the server could not be notified.'
    ),
    onSettled: () => router.replace('/login')
  });
  const tabs = session ? tabMap[session.role] : [];
  const visibleTabNames = new Set(tabs.map((tab) => tab.name));

  if (isRestoring) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.background }}>
        <ActivityIndicator color={theme.colors.primary} />
      </View>
    );
  }
  if (!session) {
    return <Redirect href="/login" />;
  }

  return (
    <>
      <NetworkBanner />
      <Tabs screenOptions={{
        tabBarPosition: Platform.OS === 'web' ? 'left' : 'bottom',
        tabBarLabelPosition: Platform.OS === 'web' ? 'beside-icon' : 'below-icon',
        headerStyle: { backgroundColor: theme.colors.card },
        headerTintColor: theme.colors.text,
        headerTitleStyle: { fontFamily: 'Poppins_600SemiBold', fontSize: 16 },
        tabBarStyle: Platform.OS === 'web'
          ? {
              width: 232,
              backgroundColor: theme.colors.card,
              borderTopWidth: 0,
              borderRightWidth: 1,
              borderRightColor: theme.colors.border,
              paddingTop: 16
            }
          : { backgroundColor: theme.colors.card, borderTopColor: theme.colors.border },
        tabBarActiveTintColor: theme.colors.primary,
        tabBarInactiveTintColor: theme.colors.muted,
        tabBarLabelStyle: { fontFamily: 'Inter_500Medium', fontSize: 10, marginBottom: 3 },
        headerRight: () => (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingRight: 8 }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={theme.dark ? 'Use light mode' : 'Use dark mode'}
              onPress={toggleTheme}
            >
              <Ionicons name={theme.dark ? 'sunny-outline' : 'moon-outline'} size={20} color={theme.colors.text} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={mutation.isPending ? 'Signing out' : 'Sign out'}
              disabled={mutation.isPending}
              onPress={() => mutation.mutate()}
            >
              <Ionicons name="log-out-outline" size={21} color={theme.colors.text} />
            </Pressable>
          </View>
        )
      }}>
        <Tabs.Screen name="home" options={{
          title: session?.role === 'teacher' ? 'Today' : session?.role === 'admin' ? 'Teaching today' : 'Home',
          tabBarLabel: session?.role === 'admin' ? 'Teaching' : 'Home',
          tabBarIcon: ({ color, size }) => <Ionicons name="home-outline" color={typeof color === 'string' ? color : theme.colors.primary} size={size} />,
          href: visibleTabNames.has('home') ? undefined : null
        }} />
        <Tabs.Screen name="overview" options={{
          title: 'School overview',
          tabBarIcon: ({ color, size }) => <Ionicons name="grid-outline" color={typeof color === 'string' ? color : theme.colors.primary} size={size} />,
          href: visibleTabNames.has('overview') ? undefined : null
        }} />
        <Tabs.Screen name="attendance" options={{
          title: 'Attendance',
          tabBarIcon: ({ color, size }) => <Ionicons name="checkmark-done-outline" color={typeof color === 'string' ? color : theme.colors.primary} size={size} />,
          href: visibleTabNames.has('attendance') ? undefined : null
        }} />
        <Tabs.Screen name="timetable" options={{
          title: 'Timetable',
          tabBarIcon: ({ color, size }) => <Ionicons name="calendar-outline" color={typeof color === 'string' ? color : theme.colors.primary} size={size} />,
          href: visibleTabNames.has('timetable') ? undefined : null
        }} />
        <Tabs.Screen name="results" options={{
          title: 'Results',
          tabBarIcon: ({ color, size }) => <Ionicons name="ribbon-outline" color={typeof color === 'string' ? color : theme.colors.primary} size={size} />,
          href: visibleTabNames.has('results') ? undefined : null
        }} />
        <Tabs.Screen name="fees" options={{
          title: 'School fees',
          tabBarIcon: ({ color, size }) => <Ionicons name="wallet-outline" color={typeof color === 'string' ? color : theme.colors.primary} size={size} />,
          href: visibleTabNames.has('fees') ? undefined : null
        }} />
        <Tabs.Screen name="marks" options={{
          title: 'Marks entry',
          tabBarIcon: ({ color, size }) => <Ionicons name="create-outline" color={typeof color === 'string' ? color : theme.colors.primary} size={size} />,
          href: visibleTabNames.has('marks') ? undefined : null
        }} />
        <Tabs.Screen name="notices" options={{
          title: 'Announcements',
          tabBarIcon: ({ color, size }) => <Ionicons name="megaphone-outline" color={typeof color === 'string' ? color : theme.colors.primary} size={size} />,
          href: visibleTabNames.has('notices') ? undefined : null
        }} />
        <Tabs.Screen name="lookup" options={{
          title: 'Quick lookup',
          tabBarIcon: ({ color, size }) => <Ionicons name="search-outline" color={typeof color === 'string' ? color : theme.colors.primary} size={size} />,
          href: visibleTabNames.has('lookup') ? undefined : null
        }} />
        <Tabs.Screen name="enrolment" options={{
          title: 'Enrollment',
          tabBarIcon: ({ color, size }) => <Ionicons name="school-outline" color={typeof color === 'string' ? color : theme.colors.primary} size={size} />,
          href: visibleTabNames.has('enrolment') ? undefined : null
        }} />
      </Tabs>
    </>
  );
}
