import { useMutation, useQuery } from '@tanstack/react-query';
import * as Print from 'expo-print';
import { useEffect, useMemo, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { api, getData } from '../lib/api';
import { useAuth } from '../providers/AuthProvider';
import { useTheme } from '../providers/ThemeProvider';
import { ActionButton, EmptyState, ErrorState, LoadingState, PageHeader, Surface } from './UI';

type CurriculumOption = {
  curriculum: string;
  title: string;
  levels: string[];
};

type EnrolmentDetail = {
  curriculum: string;
  title: string;
  level: string;
  compulsory: string[];
  electives: string[];
  subsidiary: string[];
  principalGroups?: Array<{ name: string; subjects: string[] }>;
  electiveCount?: number | { min: number; max: number } | null;
  principalCount?: number | null;
};

type StudentProfile = {
  studentId: string;
  name: string;
  photoUrl: string | null;
};

type EnrolmentRecord = {
  id: string;
  studentId: string;
  academicYear: string;
  curriculum: string;
  level: string;
  subjects: string[];
  fee: number;
  status: string;
  amountPaid?: number | null;
  createdAt?: string;
  paidAt?: string | null;
  examRegisteredAt?: string | null;
};

const numberFormat = new Intl.NumberFormat('en-UG', { maximumFractionDigits: 0 });

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[character] ?? character);
}

function registrationHtml(enrolment: EnrolmentRecord, studentName: string, photoUrl: string | null) {
  const subjects = enrolment.subjects.map((subject) => `<li>${escapeHtml(subject)}</li>`).join('');
  const registeredAt = enrolment.createdAt ? new Date(enrolment.createdAt).toLocaleString('en-UG') : 'Not available';
  const examRegisteredAt = enrolment.examRegisteredAt ? new Date(enrolment.examRegisteredAt).toLocaleString('en-UG') : 'Not registered';
  const photo = photoUrl
    ? `<img class="student-photo" src="${escapeHtml(photoUrl)}" alt="Student profile photo">`
    : '<div class="student-photo missing">Photo not on file</div>';
  return `<!doctype html>
    <html><head><meta name="viewport" content="width=device-width, initial-scale=1">
    <style>
      body { font-family: Arial, sans-serif; color: #172033; margin: 40px; }
      h1 { color: #2346a0; margin-bottom: 4px; }
      .subtitle { color: #56627a; margin-top: 0; }
      .details { border: 1px solid #cbd5e1; border-radius: 8px; padding: 18px; margin: 24px 0; }
      .details p { margin: 8px 0; }
      .student-header { display: flex; align-items: center; gap: 20px; }
      .student-photo { width: 110px; height: 130px; object-fit: cover; border: 1px solid #cbd5e1; border-radius: 8px; }
      .student-photo.missing { display: flex; align-items: center; justify-content: center; padding: 8px; box-sizing: border-box; color: #56627a; text-align: center; font-size: 12px; }
      ul { line-height: 1.8; }
      .status { text-transform: uppercase; font-weight: bold; }
      .note { margin-top: 36px; color: #56627a; font-size: 12px; }
    </style></head><body>
      <h1>Exam Registration Proof</h1>
      <p class="subtitle">Paid subject enrollment and exam registration confirmation</p>
      <div class="student-header">${photo}<div><p><strong>Student:</strong> ${escapeHtml(studentName)}</p><p><strong>Student ID:</strong> ${escapeHtml(enrolment.studentId)}</p></div></div>
      <div class="details">
        <p><strong>Registration number:</strong> ${escapeHtml(enrolment.id)}</p>
        <p><strong>Academic year:</strong> ${escapeHtml(enrolment.academicYear)}</p>
        <p><strong>Curriculum:</strong> ${escapeHtml(enrolment.curriculum)}</p>
        <p><strong>Class level:</strong> ${escapeHtml(enrolment.level)}</p>
        <p><strong>Registration date:</strong> ${escapeHtml(registeredAt)}</p>
        <p><strong>Exam registration date:</strong> ${escapeHtml(examRegisteredAt)}</p>
        <p><strong>Enrollment status:</strong> <span class="status">${escapeHtml(enrolment.status.replaceAll('_', ' '))}</span></p>
        <p><strong>Fee:</strong> UGX ${numberFormat.format(enrolment.fee)}</p>
        <p><strong>Amount paid:</strong> UGX ${numberFormat.format(enrolment.amountPaid ?? 0)}</p>
      </div>
      <h2>Registered subjects</h2><ul>${subjects}</ul>
      <p class="note">Keep this document as proof of your exam registration and present it when required for exam entry.</p>
    </body></html>`;
}

export function EnrolmentWizard() {
  const { session } = useAuth();
  const { theme } = useTheme();
  const [curriculum, setCurriculum] = useState('lower-secondary');
  const [level, setLevel] = useState<string>('S.1');
  const [selectedSubjects, setSelectedSubjects] = useState<string[]>([]);
  const [selectedGroup, setSelectedGroup] = useState<string | null>(null);
  const [enrolment, setEnrolment] = useState<EnrolmentRecord | null>(null);
  const [paymentMessage, setPaymentMessage] = useState('');
  const [partialAmount, setPartialAmount] = useState('');
  const [printError, setPrintError] = useState('');

  const profileQuery = useQuery({
    queryKey: ['student-profile', session?.id],
    queryFn: async () => getData<{ profile: StudentProfile }>('/api/profile/me'),
    enabled: session?.role === 'student'
  });

  const optionsQuery = useQuery({
    queryKey: ['enrolment-options'],
    queryFn: async () => getData<{ options: CurriculumOption[] }>('/api/enrolment/options')
  });

  const academicYearQuery = useQuery({
    queryKey: ['school-academic-year'],
    queryFn: async () => getData<{ academicYear: string }>('/api/enrolment/academic-year')
  });

  const levelOptions = useMemo(() => {
    const selected = optionsQuery.data?.options.find((option) => option.curriculum === curriculum);
    return selected?.levels ?? [];
  }, [curriculum, optionsQuery.data]);

  useEffect(() => {
    if (!levelOptions.length) return;
    if (!levelOptions.includes(level)) {
      setLevel(levelOptions[0]);
    }
  }, [level, levelOptions]);

  const detailQuery = useQuery({
    queryKey: ['enrolment-detail', curriculum, level],
    queryFn: async () => getData<EnrolmentDetail>(`/api/enrolment/options/${encodeURIComponent(curriculum)}/${encodeURIComponent(level)}`),
    enabled: Boolean(curriculum && level)
  });

  const historyQuery = useQuery({
    queryKey: ['enrolment-history', session?.id],
    queryFn: async () => getData<{ items: EnrolmentRecord[] }>('/api/enrolment/my'),
    enabled: Boolean(session)
  });

  const academicYear = academicYearQuery.data?.academicYear;
  const currentYearEnrolment = historyQuery.data?.items.find((record) => record.academicYear === academicYear);

  useEffect(() => {
    if (!detailQuery.data) return;
    const detail = detailQuery.data;
    const base = [...(detail.compulsory ?? [])];
    if (curriculum === 'advanced-secondary') {
      const group = detail.principalGroups?.[0];
      if (group) {
        const principalSubjects = [...group.subjects];
        const subsidiary = detail.subsidiary?.includes('Subsidiary Mathematics') && principalSubjects.includes('Physics') && !principalSubjects.includes('Mathematics')
          ? 'Subsidiary Mathematics'
          : 'Subsidiary ICT';
        const next = [...new Set([...principalSubjects, 'General Paper (GP)', subsidiary])];
        setSelectedSubjects(next);
        setSelectedGroup(group.name);
      }
      return;
    }

    if (detail.compulsory.length > 0 && !selectedSubjects.length) {
      setSelectedSubjects(base);
    }
  }, [curriculum, detailQuery.data, selectedSubjects.length]);

  const availableSubjects = useMemo(() => {
    if (!detailQuery.data) return [];
    const detail = detailQuery.data;
    return [...new Set([...(detail.compulsory ?? []), ...(detail.electives ?? []), ...(detail.subsidiary ?? [])])];
  }, [detailQuery.data]);

  const electiveRequirement = detailQuery.data?.electiveCount;
  const isLowerSecondary = curriculum === 'lower-secondary';

  const toggleSubject = (subject: string) => {
    if (isLowerSecondary && detailQuery.data?.compulsory.includes(subject)) {
      return;
    }

    setSelectedSubjects((current) => {
      const exists = current.includes(subject);
      if (exists) {
        return current.filter((item) => item !== subject);
      }
      return [...current, subject];
    });
  };

  const selectGroup = (groupName: string, subjects: string[]) => {
    const detail = detailQuery.data;
    const subsidiary = detail?.subsidiary?.includes('Subsidiary Mathematics') && subjects.includes('Physics') && !subjects.includes('Mathematics')
      ? 'Subsidiary Mathematics'
      : 'Subsidiary ICT';
    setSelectedSubjects([...new Set([...subjects, 'General Paper (GP)', subsidiary])]);
    setSelectedGroup(groupName);
  };

  const registerMutation = useMutation({
    mutationFn: async () => {
      if (!session) {
        throw new Error('You must sign in before enrolling.');
      }
      const response = await api.post('/api/enrolment/register', {
        studentId: session.id,
        curriculum,
        level,
        subjects: selectedSubjects
      });
      return response.data.data as { enrolment: EnrolmentRecord; message: string };
    },
    onSuccess: async () => {
      await historyQuery.refetch();
    }
  });

  const paymentMutation = useMutation({
    mutationFn: async ({ enrolmentId, amount }: { enrolmentId: string; amount: number }) => {
      if (!enrolment && !historyQuery.data?.items.some((record) => record.id === enrolmentId)) {
        throw new Error('There is no enrollment to pay for yet.');
      }
      const response = await api.post(`/api/enrolment/payments/${enrolmentId}/confirm`, {
        amount,
        method: 'mobile-money'
      });
      return response.data.data as { enrolment: EnrolmentRecord; message: string };
    },
    onSuccess: (data) => {
      setEnrolment(data.enrolment);
      setPaymentMessage(data.message);
      setPartialAmount('');
      void historyQuery.refetch();
    }
  });

  const examRegistrationMutation = useMutation({
    mutationFn: async (enrolmentId: string) => {
      const response = await api.post(`/api/enrolment/${enrolmentId}/exam-registration`);
      return response.data.data as { enrolment: EnrolmentRecord; message: string };
    },
    onSuccess: async (data) => {
      if (data.enrolment.academicYear === academicYear) {
        setEnrolment(data.enrolment);
      }
      await historyQuery.refetch();
    }
  });

  const canSubmit = Boolean(detailQuery.data && selectedSubjects.length > 0 && !registerMutation.isPending);
  const selectedGroupData = detailQuery.data?.principalGroups?.find((group) => group.name === selectedGroup);
  const displayedEnrolment = enrolment ?? currentYearEnrolment ?? null;
  const printRegistration = async (record: EnrolmentRecord) => {
    setPrintError('');
    try {
      await Print.printAsync({
        html: registrationHtml(record, profileQuery.data?.profile.name ?? session?.name ?? 'Student', profileQuery.data?.profile.photoUrl ?? null)
      });
    } catch (error) {
      setPrintError(error instanceof Error ? error.message : 'Could not print the registration proof.');
    }
  };

  if (optionsQuery.isPending) {
    return <LoadingState />;
  }

  if (optionsQuery.isError) {
    return <ErrorState message={optionsQuery.error.message} retry={() => void optionsQuery.refetch()} />;
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <PageHeader
        eyebrow="Student enrolment"
        title={academicYear ? `Enrollment ${academicYear}` : 'Student enrollment'}
        subtitle="The current academic year shows your registered subjects. Older registrations remain in history."
      />

      {academicYearQuery.isPending || historyQuery.isPending ? <LoadingState /> : null}
      {academicYearQuery.isError ? <ErrorState message={academicYearQuery.error.message} retry={() => void academicYearQuery.refetch()} /> : null}
      {historyQuery.isError ? <ErrorState message={historyQuery.error.message} retry={() => void historyQuery.refetch()} /> : null}
      {profileQuery.isPending ? <LoadingState /> : null}
      {profileQuery.isError ? <ErrorState message={profileQuery.error.message} retry={() => void profileQuery.refetch()} /> : null}

      {profileQuery.data ? (
        <Surface style={styles.profilePanel}>
          {profileQuery.data.profile.photoUrl ? (
            <Image
              accessibilityLabel={`${profileQuery.data.profile.name}'s profile photo`}
              source={{ uri: profileQuery.data.profile.photoUrl }}
              style={styles.profilePhoto}
            />
          ) : (
            <View style={[styles.photoPlaceholder, { backgroundColor: theme.colors.background, borderColor: theme.colors.border }]}>
              <Text style={[styles.meta, { color: theme.colors.muted }]}>Photo not on file</Text>
            </View>
          )}
          <View style={styles.profileCopy}>
            <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>{profileQuery.data.profile.name}</Text>
            <Text style={[styles.meta, { color: theme.colors.muted }]}>Student ID: {profileQuery.data.profile.studentId}</Text>
            {academicYear ? <Text style={[styles.meta, { color: theme.colors.muted }]}>Academic year: {academicYear}</Text> : null}
          </View>
        </Surface>
      ) : null}

      {academicYearQuery.isSuccess && historyQuery.isSuccess && !currentYearEnrolment ? (
      <>
      <Surface style={styles.panel}>
        <Text style={[styles.label, { color: theme.colors.muted }]}>Curriculum</Text>
        <View style={styles.chipRow}>
          {optionsQuery.data?.options.map((option) => (
            <Pressable
              key={option.curriculum}
              accessibilityRole="button"
              onPress={() => setCurriculum(option.curriculum)}
              style={[styles.chip, { backgroundColor: curriculum === option.curriculum ? theme.colors.primary : theme.colors.background, borderColor: theme.colors.border }]}
            >
              <Text style={[styles.chipText, { color: curriculum === option.curriculum ? '#FFFFFF' : theme.colors.text }]}>{option.title}</Text>
            </Pressable>
          ))}
        </View>
      </Surface>

      <Surface style={styles.panel}>
        <Text style={[styles.label, { color: theme.colors.muted }]}>Class level</Text>
        <View style={styles.chipRow}>
          {levelOptions.map((option) => (
            <Pressable
              key={option}
              accessibilityRole="button"
              onPress={() => setLevel(option)}
              style={[styles.chip, { backgroundColor: level === option ? theme.colors.primary : theme.colors.background, borderColor: theme.colors.border }]}
            >
              <Text style={[styles.chipText, { color: level === option ? '#FFFFFF' : theme.colors.text }]}>{option}</Text>
            </Pressable>
          ))}
        </View>
      </Surface>

      {detailQuery.isPending ? <LoadingState /> : null}
      {detailQuery.isError ? <ErrorState message={detailQuery.error.message} retry={() => void detailQuery.refetch()} /> : null}

      {detailQuery.data ? (
        <Surface style={styles.panel}>
          <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>{detailQuery.data.title}</Text>

          {curriculum === 'advanced-secondary' ? (
            <View style={styles.groupGrid}>
              {detailQuery.data.principalGroups?.map((group) => {
                const isActive = selectedGroup === group.name;
                return (
                  <Pressable
                    key={group.name}
                    accessibilityRole="button"
                    onPress={() => selectGroup(group.name, group.subjects)}
                    style={[styles.groupCard, { backgroundColor: isActive ? theme.colors.primary : theme.colors.background, borderColor: theme.colors.border }]}
                  >
                    <Text style={[styles.groupTitle, { color: isActive ? '#FFFFFF' : theme.colors.text }]}>{group.name}</Text>
                    <Text style={[styles.groupSubjects, { color: isActive ? '#E2E8F0' : theme.colors.muted }]}>{group.subjects.join(' • ')}</Text>
                  </Pressable>
                );
              })}
            </View>
          ) : (
            <View style={styles.subjectGrid}>
              <Text style={[styles.meta, { color: theme.colors.muted }]}>Required subjects are pre-selected.</Text>
              {availableSubjects.map((subject) => {
                const compulsory = detailQuery.data.compulsory.includes(subject);
                const selected = selectedSubjects.includes(subject);
                return (
                  <Pressable
                    key={subject}
                    disabled={compulsory}
                    accessibilityRole="button"
                    onPress={() => toggleSubject(subject)}
                    style={[styles.subjectChip, { backgroundColor: selected ? theme.colors.primary : theme.colors.background, borderColor: compulsory ? theme.colors.border : theme.colors.border, opacity: compulsory ? 0.85 : 1 }]}
                  >
                    <Text style={[styles.subjectText, { color: selected ? '#FFFFFF' : theme.colors.text }]}>{subject}</Text>
                    {compulsory ? <Text style={[styles.badge, { color: '#FFFFFF' }]}>Required</Text> : null}
                  </Pressable>
                );
              })}
            </View>
          )}

          <Text style={[styles.meta, { color: theme.colors.muted }]}>
            {curriculum === 'advanced-secondary'
              ? `Principal group: ${selectedGroupData?.name ?? 'Select a combination'}`
              : `Selected ${selectedSubjects.length} subjects`}
          </Text>
        </Surface>
      ) : null}
      </>
      ) : null}

      {registerMutation.isError ? (
        <Surface style={styles.alert}>
          <Text style={[styles.alertText, { color: theme.colors.danger }]}>{registerMutation.error.message}</Text>
        </Surface>
      ) : null}

      {displayedEnrolment && displayedEnrolment.status !== 'enrolled' ? (
        <Surface style={styles.summary}>
          <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Enrollment for {displayedEnrolment.academicYear}</Text>
          <Text style={[styles.meta, { color: theme.colors.muted }]}>Registration: {displayedEnrolment.id}</Text>
          <Text style={[styles.meta, { color: theme.colors.muted }]}>Subjects: {displayedEnrolment.subjects.join(', ')}</Text>
          <Text style={[styles.meta, { color: theme.colors.muted }]}>Fee: UGX {numberFormat.format(displayedEnrolment.fee)}</Text>
          <Text style={[styles.meta, { color: theme.colors.muted }]}>Paid: UGX {numberFormat.format(displayedEnrolment.amountPaid ?? 0)}</Text>
          <Text style={[styles.meta, { color: theme.colors.muted }]}>Remaining: UGX {numberFormat.format(Math.max(0, displayedEnrolment.fee - (displayedEnrolment.amountPaid ?? 0)))}</Text>
          {paymentMessage ? <Text style={[styles.successText, { color: theme.colors.success }]}>{paymentMessage}</Text> : null}
          {paymentMutation.isError ? <Text style={[styles.alertText, { color: theme.colors.danger }]}>{paymentMutation.error.message}</Text> : null}
          <Text style={[styles.label, { color: theme.colors.muted }]}>Partial payment amount (UGX)</Text>
          <TextInput
            accessibilityLabel="Partial enrollment payment amount"
            keyboardType="number-pad"
            value={partialAmount}
            onChangeText={(value) => setPartialAmount(value.replace(/[^\d]/g, ''))}
            placeholder="Enter an amount less than the balance"
            placeholderTextColor={theme.colors.muted}
            style={[styles.input, { color: theme.colors.text, borderColor: theme.colors.border, backgroundColor: theme.colors.background }]}
          />
          <ActionButton
            title={paymentMutation.isPending ? 'Processing payment…' : 'Make partial payment'}
            icon="card-outline"
            disabled={
              paymentMutation.isPending
              || !Number.isFinite(Number(partialAmount))
              || Number(partialAmount) <= 0
              || Number(partialAmount) >= displayedEnrolment.fee - (displayedEnrolment.amountPaid ?? 0)
            }
            onPress={() => paymentMutation.mutate({ enrolmentId: displayedEnrolment.id, amount: Number(partialAmount) })}
          />
          <ActionButton
            title={`Pay full balance · UGX ${numberFormat.format(Math.max(0, displayedEnrolment.fee - (displayedEnrolment.amountPaid ?? 0)))}`}
            icon="checkmark-circle-outline"
            variant="quiet"
            disabled={paymentMutation.isPending}
            onPress={() => paymentMutation.mutate({
              enrolmentId: displayedEnrolment.id,
              amount: Math.max(0, displayedEnrolment.fee - (displayedEnrolment.amountPaid ?? 0))
            })}
          />
        </Surface>
      ) : null}

      {!currentYearEnrolment && !enrolment && historyQuery.isSuccess && academicYearQuery.isSuccess ? (
        <ActionButton
          title={registerMutation.isPending ? 'Saving enrollment…' : `Enroll in selected subjects for ${academicYear}`}
          icon="checkmark-circle-outline"
          disabled={!canSubmit}
          onPress={() => {
            void registerMutation.mutateAsync().then((data) => {
              setEnrolment(data.enrolment);
              setPaymentMessage('');
            });
          }}
        />
      ) : null}

      {displayedEnrolment?.status === 'enrolled' ? (
        <Surface style={styles.success}>
          <Text style={[styles.successTitle, { color: theme.colors.success }]}>Current subjects · {displayedEnrolment.academicYear}</Text>
          <Text style={[styles.successText, { color: theme.colors.text }]}>{displayedEnrolment.subjects.join(', ')}</Text>
          {examRegistrationMutation.isError ? <Text style={[styles.alertText, { color: theme.colors.danger }]}>{examRegistrationMutation.error.message}</Text> : null}
          {examRegistrationMutation.isSuccess ? <Text style={[styles.successText, { color: theme.colors.success }]}>{examRegistrationMutation.data.message}</Text> : null}
          {displayedEnrolment.examRegisteredAt ? (
            <>
              <Text style={[styles.successText, { color: theme.colors.success }]}>Exam registration complete.</Text>
              <ActionButton title="Print exam registration proof" icon="print-outline" onPress={() => void printRegistration(displayedEnrolment)} />
            </>
          ) : (
            <>
              <Text style={[styles.successText, { color: theme.colors.success }]}>Fees fully paid. You can now register for exams.</Text>
              <ActionButton
                title={examRegistrationMutation.isPending ? 'Registering…' : 'Register for exams'}
                icon="school-outline"
                disabled={examRegistrationMutation.isPending}
                onPress={() => examRegistrationMutation.mutate(displayedEnrolment.id)}
              />
            </>
          )}
        </Surface>
      ) : null}

      {printError ? (
        <Surface style={styles.alert}>
          <Text style={[styles.alertText, { color: theme.colors.danger }]}>{printError}</Text>
        </Surface>
      ) : null}

      <Surface style={styles.history}>
        <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Enrollment and registration history</Text>
        <Text style={[styles.meta, { color: theme.colors.muted }]}>Each entry shows the subjects registered for that school year.</Text>
        {historyQuery.data?.items.length === 0 ? (
          <EmptyState title="No registrations yet" message="Your enrollments will appear here after you register for subjects." icon="school-outline" />
        ) : null}
        {historyQuery.data?.items.map((record) => (
          <View key={record.id} style={[styles.historyItem, { borderTopColor: theme.colors.border }]}>
            <View style={styles.historyCopy}>
              <Text style={[styles.historyTitle, { color: theme.colors.text }]}>{record.academicYear} · {record.level}</Text>
              <Text style={[styles.meta, { color: theme.colors.muted }]}>Subjects: {record.subjects.join(', ')}</Text>
              <Text style={[styles.meta, { color: theme.colors.muted }]}>
                {record.createdAt ? new Date(record.createdAt).toLocaleDateString('en-UG') : 'Date unavailable'} · {record.status.replaceAll('_', ' ')}
              </Text>
              <Text style={[styles.meta, { color: theme.colors.muted }]}>Fee: UGX {numberFormat.format(record.fee)}</Text>
            </View>
            {record.examRegisteredAt ? (
              <ActionButton title="Print exam registration proof" icon="print-outline" variant="quiet" onPress={() => void printRegistration(record)} />
            ) : record.status === 'enrolled' ? (
              <ActionButton
                title={examRegistrationMutation.isPending ? 'Registering…' : 'Register for exams'}
                icon="school-outline"
                variant="quiet"
                disabled={examRegistrationMutation.isPending}
                onPress={() => examRegistrationMutation.mutate(record.id)}
              />
            ) : (
              <Text style={[styles.meta, { color: theme.colors.muted }]}>Complete payment to register for exams.</Text>
            )}
          </View>
        ))}
      </Surface>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, gap: 16, paddingBottom: 40 },
  panel: { padding: 16, gap: 12 },
  label: { fontFamily: 'Inter_600SemiBold', fontSize: 12, textTransform: 'uppercase', letterSpacing: 0.8 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 10 },
  chipText: { fontFamily: 'Inter_600SemiBold', fontSize: 13 },
  sectionTitle: { fontFamily: 'Poppins_700Bold', fontSize: 18 },
  groupGrid: { gap: 10 },
  groupCard: { borderWidth: 1, borderRadius: 14, padding: 12, gap: 4 },
  groupTitle: { fontFamily: 'Poppins_600SemiBold', fontSize: 15 },
  groupSubjects: { fontFamily: 'Inter_400Regular', fontSize: 12, lineHeight: 18 },
  subjectGrid: { gap: 8 },
  subjectChip: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  subjectText: { fontFamily: 'Inter_500Medium', fontSize: 13, flexShrink: 1 },
  badge: { fontFamily: 'Inter_600SemiBold', fontSize: 10, textTransform: 'uppercase', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999, backgroundColor: '#2DD4BF', overflow: 'hidden' },
  meta: { fontFamily: 'Inter_400Regular', fontSize: 12, lineHeight: 18 },
  profilePanel: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16 },
  profilePhoto: { width: 88, height: 104, borderRadius: 10, resizeMode: 'cover' },
  photoPlaceholder: { width: 88, height: 104, borderRadius: 10, borderWidth: 1, alignItems: 'center', justifyContent: 'center', padding: 8 },
  profileCopy: { flex: 1, gap: 4 },
  summary: { padding: 16, gap: 10 },
  input: { minHeight: 46, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, fontFamily: 'Inter_400Regular', fontSize: 14 },
  history: { padding: 16, gap: 12 },
  historyItem: { borderTopWidth: 1, paddingTop: 12, gap: 10 },
  historyCopy: { gap: 4 },
  historyTitle: { fontFamily: 'Poppins_600SemiBold', fontSize: 15 },
  alert: { padding: 12 },
  alertText: { fontFamily: 'Inter_500Medium', fontSize: 13 },
  success: { padding: 16, gap: 8 },
  successTitle: { fontFamily: 'Poppins_700Bold', fontSize: 18 },
  successText: { fontFamily: 'Inter_400Regular', fontSize: 13, lineHeight: 18 }
});
