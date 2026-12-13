import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { z } from 'zod';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SchoolBrand } from '../components/SchoolBrand';
import { ActionButton, Surface } from '../components/UI';
import { RegistrationCredentials, useAuth } from '../providers/AuthProvider';
import { useTheme } from '../providers/ThemeProvider';
import { Role } from '../theme';

const roleOptions: { value: Role; label: string }[] = [
  { value: 'student', label: 'Student' },
  { value: 'teacher', label: 'Teacher' },
  { value: 'admin', label: 'Administrator' }
];

function toIsoDate(year: number, month: number, day: number): string | null {
  if (year < 1000 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }

  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year
    || date.getUTCMonth() !== month - 1
    || date.getUTCDate() !== day
    || date > new Date()
  ) {
    return null;
  }

  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function normalizeDateOfBirth(value: string): string | null {
  const input = value.trim();
  const isoDate = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(input);
  if (isoDate) {
    return toIsoDate(Number(isoDate[1]), Number(isoDate[2]), Number(isoDate[3]));
  }

  const localDate = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(input);
  if (localDate) {
    return toIsoDate(Number(localDate[3]), Number(localDate[2]), Number(localDate[1]));
  }

  return null;
}

const registrationSchema = z.object({
  fullName: z.string().trim().min(1, 'Enter your full name.'),
  email: z.string().trim().email('Enter a valid email address.'),
  password: z.string()
    .min(12, 'Use at least 12 characters.')
    .max(128, 'Use no more than 128 characters.')
    .regex(/[a-z]/, 'Add a lowercase letter.')
    .regex(/[A-Z]/, 'Add an uppercase letter.')
    .regex(/\d/, 'Add a number.')
    .regex(/[^A-Za-z0-9\s]/, 'Add a symbol.')
});

export default function RegisterScreen() {
  const { register } = useAuth();
  const { theme } = useTheme();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<Role>('student');
  const [admissionNo, setAdmissionNo] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [staffNo, setStaffNo] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async () => {
    setError('');
    const parsed = registrationSchema.safeParse({ fullName, email, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0].message);
      return;
    }

    let credentials: RegistrationCredentials;
    if (role === 'student') {
      if (!admissionNo.trim()) {
        setError('Enter your student admission number.');
        return;
      }
      const normalizedDateOfBirth = normalizeDateOfBirth(dateOfBirth);
      if (!normalizedDateOfBirth) {
        setError('Enter a valid date of birth as DD/MM/YYYY or YYYY-MM-DD.');
        return;
      }
      credentials = {
        role,
        admissionNo: admissionNo.trim(),
        dateOfBirth: normalizedDateOfBirth
      };
    } else if (role === 'teacher') {
      if (!staffNo.trim()) {
        setError('Enter your staff number.');
        return;
      }
      credentials = { role, staffNo: staffNo.trim() };
    } else {
      credentials = { role };
    }

    setSubmitting(true);
    try {
      await register(parsed.data.fullName, parsed.data.email.toLowerCase(), parsed.data.password, credentials);
      router.replace('/login');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to create your account right now.';
      setError(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: theme.colors.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <SchoolBrand compact />
        <Text style={[styles.title, { color: theme.colors.text }]}>Create account</Text>
        <Text style={[styles.subtitle, { color: theme.colors.muted }]}>Register for your school portal.</Text>

        <Surface style={styles.form}>
          <View style={styles.field}>
            <Text style={[styles.label, { color: theme.colors.text }]}>Account type</Text>
            <View accessibilityLabel="Account type" accessibilityRole="radiogroup" style={styles.roleOptions}>
              {roleOptions.map((option) => {
                const selected = role === option.value;
                return (
                  <Pressable
                    key={option.value}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: selected }}
                    onPress={() => setRole(option.value)}
                    style={[
                      styles.roleOption,
                      {
                        backgroundColor: selected ? `${theme.colors.primary}12` : theme.colors.background,
                        borderColor: selected ? theme.colors.primary : theme.colors.border
                      }
                    ]}
                  >
                    <Text style={[styles.roleOptionText, { color: selected ? theme.colors.primary : theme.colors.text }]}>
                      {option.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {role === 'student' ? (
            <>
              <View style={styles.field}>
                <Text style={[styles.label, { color: theme.colors.text }]}>Student admission number</Text>
                <TextInput
                  accessibilityLabel="Student admission number"
                  autoCapitalize="characters"
                  value={admissionNo}
                  onChangeText={setAdmissionNo}
                  style={[styles.input, { color: theme.colors.text, borderColor: theme.colors.border, backgroundColor: theme.colors.background }]}
                  placeholder="Enter your admission number"
                  placeholderTextColor={theme.colors.muted}
                />
              </View>
              <View style={styles.field}>
                <Text style={[styles.label, { color: theme.colors.text }]}>Date of birth</Text>
                <TextInput
                  accessibilityLabel="Date of birth"
                  autoComplete="birthdate-full"
                  keyboardType="numbers-and-punctuation"
                  value={dateOfBirth}
                  onChangeText={setDateOfBirth}
                  style={[styles.input, { color: theme.colors.text, borderColor: theme.colors.border, backgroundColor: theme.colors.background }]}
                  placeholder="DD/MM/YYYY or YYYY-MM-DD"
                  placeholderTextColor={theme.colors.muted}
                />
              </View>
            </>
          ) : null}

          {role === 'teacher' ? (
            <View style={styles.field}>
              <Text style={[styles.label, { color: theme.colors.text }]}>Staff number</Text>
              <TextInput
                accessibilityLabel="Staff number"
                autoCapitalize="characters"
                value={staffNo}
                onChangeText={setStaffNo}
                style={[styles.input, { color: theme.colors.text, borderColor: theme.colors.border, backgroundColor: theme.colors.background }]}
                placeholder="Enter your staff number"
                placeholderTextColor={theme.colors.muted}
              />
            </View>
          ) : null}

          <View style={styles.field}>
            <Text style={[styles.label, { color: theme.colors.text }]}>Full name</Text>
            <TextInput
              placeholder="Enter your full name"
              value={fullName}
              onChangeText={setFullName}
              style={[styles.input, { color: theme.colors.text, borderColor: theme.colors.border, backgroundColor: theme.colors.background }]}
              placeholderTextColor={theme.colors.muted}
            />
          </View>

          <View style={styles.field}>
            <Text style={[styles.label, { color: theme.colors.text }]}>Email address</Text>
            <TextInput
              placeholder="you@school.edu"
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              value={email}
              onChangeText={setEmail}
              style={[styles.input, { color: theme.colors.text, borderColor: theme.colors.border, backgroundColor: theme.colors.background }]}
              placeholderTextColor={theme.colors.muted}
            />
          </View>

          <View style={styles.field}>
            <Text style={[styles.label, { color: theme.colors.text }]}>Password</Text>
            <View style={styles.passwordWrap}>
              <TextInput
                placeholder="Create a password"
                autoCapitalize="none"
                autoComplete="new-password"
                maxLength={128}
                secureTextEntry={!showPassword}
                value={password}
                onChangeText={setPassword}
                style={[styles.input, styles.passwordInput, { color: theme.colors.text, borderColor: theme.colors.border, backgroundColor: theme.colors.background }]}
                placeholderTextColor={theme.colors.muted}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                onPress={() => setShowPassword((current) => !current)}
                style={styles.passwordToggle}
              >
                <Ionicons name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={20} color={theme.colors.muted} />
              </Pressable>
            </View>
            <Text style={[styles.passwordHint, { color: theme.colors.muted }]}>
              12–128 characters with uppercase and lowercase letters, a number, and a symbol.
            </Text>
          </View>

          {error ? <Text style={[styles.error, { color: theme.colors.danger }]}>{error}</Text> : null}

          <ActionButton title={submitting ? 'Creating account…' : 'Create account'} icon="person-add-outline" onPress={handleSubmit} disabled={submitting} />
        </Surface>

        <Text style={[styles.footer, { color: theme.colors.muted }]}>Already have an account? <Text onPress={() => router.replace('/login')} style={[styles.link, { color: theme.colors.primary }]}>Sign in</Text></Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, justifyContent: 'center', padding: 24, gap: 12 },
  title: { fontFamily: 'Poppins_700Bold', fontSize: 24, textAlign: 'center' },
  subtitle: { fontFamily: 'Inter_400Regular', fontSize: 14, textAlign: 'center', marginBottom: 8 },
  form: { padding: 20, gap: 16 },
  field: { gap: 7 },
  roleOptions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  roleOption: { width: '48%', minHeight: 44, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderRadius: 12, paddingHorizontal: 8 },
  roleOptionText: { fontFamily: 'Inter_500Medium', fontSize: 13 },
  label: { fontFamily: 'Inter_600SemiBold', fontSize: 13 },
  input: { width: '100%', minHeight: 48, borderWidth: 1, borderRadius: 12, paddingHorizontal: 13, fontFamily: 'Inter_400Regular', fontSize: 14 },
  passwordWrap: { position: 'relative', justifyContent: 'center' },
  passwordInput: { paddingRight: 48 },
  passwordToggle: { position: 'absolute', right: 4, width: 42, height: 44, alignItems: 'center', justifyContent: 'center' },
  error: { fontFamily: 'Inter_500Medium', fontSize: 12 },
  passwordHint: { fontFamily: 'Inter_400Regular', fontSize: 11, lineHeight: 16 },
  footer: { textAlign: 'center', fontFamily: 'Inter_400Regular', fontSize: 12 },
  link: { fontFamily: 'Inter_600SemiBold' }
});
