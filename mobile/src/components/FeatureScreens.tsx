import Ionicons from '@expo/vector-icons/Ionicons';
import { useQuery } from '@tanstack/react-query';
import { useCallback } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { getData } from '../lib/api';
import { useAuth } from '../providers/AuthProvider';
import { useTheme } from '../providers/ThemeProvider';
import { palette, Role } from '../theme';
import { EmptyState, ErrorState, LoadingState, PageHeader, Screen, Surface } from './UI';

type ScreenKey = 'home' | 'attendance' | 'timetable' | 'results' | 'fees' | 'marks' | 'notices' | 'overview' | 'lookup';

type Item = {
  id?: string | number;
  studentId?: string | number;
  student_id?: string | number;
  title?: string;
  name?: string;
  fullName?: string;
  className?: string;
  subject?: string;
  message?: string;
  status?: string;
  date?: string;
  subtitle?: string;
  room?: string;
};

type LookupSection = {
  title: string;
  items: Item[];
};

const screenContent: Record<ScreenKey, { title: string; subtitle: string; icon: keyof typeof Ionicons.glyphMap }> = {
  home: { title: 'Home', subtitle: 'Your school day at a glance.', icon: 'home-outline' },
  attendance: { title: 'Attendance', subtitle: 'Check attendance and class registers.', icon: 'checkmark-done-outline' },
  timetable: { title: 'Timetable', subtitle: 'Your lessons and school-day schedule.', icon: 'calendar-outline' },
  results: { title: 'Results', subtitle: 'Exam results and progress by term.', icon: 'ribbon-outline' },
  fees: { title: 'School fees', subtitle: 'Balances and payment history.', icon: 'wallet-outline' },
  marks: { title: 'Marks entry', subtitle: 'Review exams and enter assessment results.', icon: 'create-outline' },
  notices: { title: 'Notices', subtitle: 'Announcements for your school community.', icon: 'megaphone-outline' },
  overview: { title: 'School overview', subtitle: 'A quick view of school activity.', icon: 'grid-outline' },
  lookup: { title: 'Quick lookup', subtitle: 'Find common school information.', icon: 'search-outline' }
};

const rolePaths: Record<Role, Partial<Record<ScreenKey, string>>> = {
  admin: {
    home: '/api/dashboard/teacher',
    overview: '/api/dashboard/admin',
    attendance: '/api/attendance/classes',
    timetable: '/api/timetable/teacher',
    marks: '/api/exams/pending',
    notices: '/api/announcements/mine',
    lookup: '/api/mobile/admin/lookups'
  },
  teacher: {
    attendance: '/api/attendance/classes',
    timetable: '/api/timetable/teacher',
    marks: '/api/exams/pending',
    notices: '/api/announcements/mine'
  },
  student: {
    attendance: '/api/attendance/me',
    fees: '/api/fees/me',
    timetable: '/api/timetable/today',
    results: '/api/results/me',
    notices: '/api/announcements/mine'
  }
};

function toItems(value: unknown): Item[] {
  if (Array.isArray(value)) {
    return value as Item[];
  }
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const entries = record.items ?? record.results ?? record.announcements ?? record.entries;
    if (Array.isArray(entries)) {
      return entries as Item[];
    }
  }
  throw new Error('The server returned an unsupported list format.');
}

function toLookupSections(value: unknown): LookupSection[] | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return null;
  }

  const sections = Object.entries(value as Record<string, unknown>);
  if (!sections.length || sections.some(([, items]) => !Array.isArray(items))) {
    return null;
  }

  return sections.map(([key, items]) => ({
    title: key.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, (character) => character.toUpperCase()),
    items: items as Item[]
  }));
}

function useApiResource(path: string, enabled = true) {
  return useQuery({
    queryKey: ['resource', path],
    queryFn: () => getData<unknown>(path),
    enabled
  });
}

function LookupResource({ data, retry }: { data: unknown; retry: () => void }) {
  const { theme } = useTheme();
  const sections = toLookupSections(data);

  if (!sections) {
    return <ErrorState message="The server returned lookup data in an unsupported format." retry={retry} />;
  }

  return (
    <View style={styles.lookupSections}>
      {sections.map((section) => (
        <View key={section.title} style={styles.lookupSection}>
          <Text style={[styles.lookupSectionTitle, { color: theme.colors.text }]}>{section.title}</Text>
          <ResourceList items={section.items} />
        </View>
      ))}
    </View>
  );
}

function ResourceList({ items }: { items: Item[] }) {
  const { theme } = useTheme();
  if (items.length === 0) {
    return <EmptyState title="Nothing to show yet" message="When your school adds information here, it will appear on this screen." />;
  }
  return (
    <Surface>
      {items.slice(0, 20).map((item, index) => {
        const title = item.title || item.name || item.subject || `School record ${index + 1}`;
        return (
          <View key={item.id ?? `${title}-${index}`} style={[styles.item, index > 0 && { borderTopColor: theme.colors.border, borderTopWidth: 1 }]}>
            <View style={[styles.itemIcon, { backgroundColor: theme.dark ? '#25334A' : '#EEF2FF' }]}>
              <Ionicons name="document-text-outline" size={18} color={theme.colors.primary} />
            </View>
            <View style={styles.itemCopy}>
              <Text style={[styles.itemTitle, { color: theme.colors.text }]}>{title}</Text>
              {item.subtitle || item.message || item.className || item.subject || item.room ? (
                <Text style={[styles.itemSubtitle, { color: theme.colors.muted }]}>
                  {item.subtitle || item.message || item.className || item.subject || item.room}
                </Text>
              ) : null}
            </View>
            {item.status ? (
              <Text style={[styles.status, { color: theme.colors.info }]}>{item.status}</Text>
            ) : null}
          </View>
        );
      })}
    </Surface>
  );
}

function DashboardResource({ path, role }: { path: string; role: Role }) {
  const query = useApiResource(path);
  const { theme } = useTheme();
  if (query.isPending) {
    return <LoadingState />;
  }
  if (query.isError) {
    return <ErrorState message={query.error.message} retry={() => void query.refetch()} />;
  }
  const data = query.data;
  const overview = data && typeof data === 'object' && !Array.isArray(data)
    ? data as Record<string, unknown>
    : null;
  const cards: [string, unknown][] = role === 'admin'
    ? [
        ['Students', overview?.activeStudents],
        ['Teachers', overview?.activeTeachers]
      ]
    : role === 'teacher'
      ? [['Today’s classes', overview?.todayClasses], ['Pending marks', overview?.pendingMarks]]
      : [['Attendance', overview?.attendanceRate], ['Latest results', overview?.latestResults]];
  return (
    <>
      <Surface style={{ backgroundColor: theme.colors.primary, borderColor: theme.colors.primary }}>
        <View style={styles.heroLine}>
          <View style={{ flex: 1 }}>
            <Text style={styles.heroEyebrow}>YOUR SCHOOL, AT A GLANCE</Text>
            <Text style={styles.heroTitle}>Keep learning moving.</Text>
            <Text style={styles.heroSubtitle}>Your school updates, all in one place.</Text>
          </View>
          <Ionicons name="school-outline" size={36} color="#FFFFFF" />
        </View>
      </Surface>
      <View style={styles.statGrid}>
        {cards.map(([label, value]) => (
          <Surface key={String(label)} style={styles.statCard}>
            <Text style={[styles.statValue, { color: theme.colors.text }]}>{formatMetric(value)}</Text>
            <Text style={[styles.itemSubtitle, { color: theme.colors.muted }]}>{String(label)}</Text>
          </Surface>
        ))}
      </View>
      <ResourceList items={toItems(overview?.latestAnnouncements ?? overview?.todaySchedule ?? overview?.notices ?? [])} />
    </>
  );
}

function formatMetric(value: unknown): string {
  if (value === undefined || value === null) {
    return '—';
  }
  if (typeof value === 'string' || typeof value === 'number') {
    return String(value);
  }
  if (Array.isArray(value)) {
    return String(value.length);
  }
  throw new Error('The dashboard returned an invalid summary value.');
}

export function HomeScreen({ screen }: { screen: ScreenKey }) {
  const { session } = useAuth();
  const { theme } = useTheme();
  const content = screenContent[screen];

  const basePath = rolePaths[session!.role][screen] || `/api/dashboard/${session!.role}`;
  const query = useApiResource(basePath);
  const onRefresh = useCallback(() => { void query.refetch(); }, [query]);
  const roleLabel = session!.role[0].toUpperCase() + session!.role.slice(1);

  return (
    <Screen refreshing={query.isRefetching} onRefresh={onRefresh}>
      <PageHeader
        eyebrow={`${roleLabel} workspace`}
        title={screen === 'overview' ? 'Good day' : `Hello, ${session!.name.split(' ')[0]}`}
        subtitle={screen === 'home' ? 'Here’s what’s happening at school today.' : content.subtitle}
        accessory={
          <Pressable accessibilityRole="button" accessibilityLabel="Profile and settings" style={[styles.avatar, { backgroundColor: palette.roles[session!.role] }]}>
            <Text style={styles.avatarText}>{session!.name.slice(0, 1).toUpperCase()}</Text>
          </Pressable>
        }
      />
      {(screen === 'home' || screen === 'overview')
        ? <DashboardResource
            path={basePath}
            role={session!.role === 'admin' && screen === 'home' ? 'teacher' : session!.role}
          />
        : query.isPending
          ? <LoadingState />
          : query.isError
            ? <ErrorState message={query.error.message} retry={onRefresh} />
            : screen === 'lookup'
              ? <LookupResource data={query.data} retry={onRefresh} />
              : <ResourceList items={toItems(query.data)} />}
      <View style={styles.helperRow}>
        <Ionicons name="information-circle-outline" size={17} color={theme.colors.muted} />
        <Text style={[styles.helperText, { color: theme.colors.muted }]}>
          {screen === 'home' ? 'Pull down to refresh your dashboard.' : 'Pull down to refresh this information.'}
        </Text>
      </View>
    </Screen>
  );
}

export function FeatureRoute({ screen }: { screen: ScreenKey }) {
  void screen;
  return <HomeScreen screen={screen} />;
}

const styles = StyleSheet.create({
  avatar: { width: 46, height: 46, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#FFFFFF', fontFamily: 'Poppins_600SemiBold', fontSize: 17 },
  heroLine: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  heroEyebrow: { color: '#B9C5FF', fontFamily: 'Inter_600SemiBold', fontSize: 10, letterSpacing: 1 },
  heroTitle: { color: '#FFFFFF', fontFamily: 'Poppins_700Bold', fontSize: 19, marginTop: 5 },
  heroSubtitle: { color: '#E0E7FF', fontFamily: 'Inter_400Regular', fontSize: 12, marginTop: 4 },
  statGrid: { flexDirection: 'row', gap: 10 },
  statCard: { flex: 1, minHeight: 90, justifyContent: 'center', padding: 12 },
  statValue: { fontFamily: 'Poppins_700Bold', fontSize: 20 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  itemIcon: { width: 38, height: 38, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  itemCopy: { flex: 1, gap: 3 },
  itemTitle: { fontFamily: 'Inter_600SemiBold', fontSize: 14 },
  itemSubtitle: { fontFamily: 'Inter_400Regular', fontSize: 12 },
  lookupSections: { gap: 16 },
  lookupSection: { gap: 8 },
  lookupSectionTitle: { fontFamily: 'Poppins_600SemiBold', fontSize: 16 },
  status: { fontFamily: 'Inter_600SemiBold', fontSize: 11, textTransform: 'capitalize' },
  helperRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6 },
  helperText: { fontFamily: 'Inter_400Regular', fontSize: 12 }
});
