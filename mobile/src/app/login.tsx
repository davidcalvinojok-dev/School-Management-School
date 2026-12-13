import Ionicons from '@expo/vector-icons/Ionicons';
import { useMutation } from '@tanstack/react-query';
import { router } from 'expo-router';
import { z } from 'zod';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View
} from 'react-native';
import { NetworkBanner } from '../components/NetworkBanner';
import { SchoolBrand } from '../components/SchoolBrand';
import { ActionButton, Surface } from '../components/UI';
import { useAuth } from '../providers/AuthProvider';
import { useTheme } from '../providers/ThemeProvider';

const formSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address.'),
  password: z.string().min(1, 'Enter your password.')
});
type FormValues = z.infer<typeof formSchema>;

export default function LoginScreen() {
  const { login } = useAuth();
  const { theme } = useTheme();
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<keyof FormValues, string>>>({});
  const mutation = useMutation({
    mutationFn: ({ email, password }: FormValues) => login(email, password),
    onSuccess: (session) => router.replace(session.role === 'admin' ? '/(app)/overview' : '/(app)/home')
  });

  function submit() {
    const parsed = formSchema.safeParse({ email, password });
    if (!parsed.success) {
      setFieldErrors({
        email: parsed.error.issues.find((issue) => issue.path[0] === 'email')?.message,
        password: parsed.error.issues.find((issue) => issue.path[0] === 'password')?.message
      });
      return;
    }
    setFieldErrors({});
    mutation.mutate(parsed.data);
  }

  const inputStyle = [
    styles.input,
    { color: theme.colors.text, borderColor: theme.colors.border, backgroundColor: theme.colors.background }
  ];

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: theme.colors.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <NetworkBanner />
      <View style={styles.container}>
        <SchoolBrand compact />
        <Text style={[styles.intro, { color: theme.colors.muted }]}>Your school day, thoughtfully organised.</Text>

        <Surface style={styles.form}>
          <View style={styles.formHeading}>
            <Text style={[styles.title, { color: theme.colors.text }]}>Welcome back</Text>
            <Text style={[styles.subtitle, { color: theme.colors.muted }]}>Sign in with your school account.</Text>
          </View>

          <View style={styles.field}>
            <Text style={[styles.label, { color: theme.colors.text }]}>Email address</Text>
            <TextInput
              accessibilityLabel="Email address"
              autoCapitalize="none"
              autoComplete="email"
              autoCorrect={false}
              keyboardType="email-address"
              onChangeText={setEmail}
              placeholder="you@school.edu"
              placeholderTextColor={theme.colors.muted}
              style={inputStyle}
              value={email}
            />
            {fieldErrors.email ? <Text style={styles.fieldError}>{fieldErrors.email}</Text> : null}
          </View>

          <View style={styles.field}>
            <Text style={[styles.label, { color: theme.colors.text }]}>Password</Text>
            <View style={styles.passwordWrap}>
              <TextInput
                accessibilityLabel="Password"
                autoComplete="current-password"
                onChangeText={setPassword}
                placeholder="Enter your password"
                placeholderTextColor={theme.colors.muted}
                secureTextEntry={!showPassword}
                style={[inputStyle, styles.passwordInput]}
                value={password}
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
            {fieldErrors.password ? <Text style={styles.fieldError}>{fieldErrors.password}</Text> : null}
          </View>

          {mutation.isError ? (
            <View style={styles.errorBox}>
              <Ionicons name="alert-circle-outline" size={18} color={theme.colors.danger} />
              <Text style={[styles.errorText, { color: theme.colors.danger }]}>{mutation.error.message}</Text>
            </View>
          ) : null}

          <ActionButton
            title={mutation.isPending ? 'Signing in…' : 'Sign in'}
            icon="arrow-forward"
            disabled={mutation.isPending}
            onPress={submit}
          />
        </Surface>

        <View style={styles.footer}>
          <Text style={[styles.footerText, { color: theme.colors.muted }]}>New to the school portal?</Text>
          <Pressable accessibilityRole="link" onPress={() => router.push('/register')}>
            <Text style={[styles.link, { color: theme.colors.primary }]}>Create account</Text>
          </Pressable>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', padding: 24, gap: 10 },
  brand: { width: 60, height: 60, borderRadius: 20, alignItems: 'center', justifyContent: 'center', alignSelf: 'center' },
  brandName: { fontFamily: 'Poppins_700Bold', fontSize: 23, textAlign: 'center', marginTop: 4 },
  intro: { fontFamily: 'Inter_400Regular', fontSize: 14, textAlign: 'center', marginBottom: 18 },
  form: { padding: 20, gap: 17 },
  formHeading: { gap: 4, marginBottom: 2 },
  title: { fontFamily: 'Poppins_700Bold', fontSize: 21 },
  subtitle: { fontFamily: 'Inter_400Regular', fontSize: 13 },
  field: { gap: 7 },
  label: { fontFamily: 'Inter_600SemiBold', fontSize: 13 },
  input: { width: '100%', minHeight: 48, borderWidth: 1, borderRadius: 12, paddingHorizontal: 13, fontFamily: 'Inter_400Regular', fontSize: 14 },
  passwordWrap: { position: 'relative', justifyContent: 'center' },
  passwordInput: { paddingRight: 48 },
  passwordToggle: { position: 'absolute', right: 4, width: 42, height: 44, alignItems: 'center', justifyContent: 'center' },
  fieldError: { fontFamily: 'Inter_400Regular', fontSize: 12, color: '#EF4444' },
  errorBox: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  errorText: { flex: 1, fontFamily: 'Inter_400Regular', fontSize: 12, lineHeight: 18 },
  footer: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 5, marginTop: 12 },
  footerText: { fontFamily: 'Inter_400Regular', fontSize: 12 },
  link: { fontFamily: 'Inter_600SemiBold', fontSize: 12 }
});
