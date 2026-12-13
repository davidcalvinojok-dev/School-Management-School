import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { api, getData } from '../lib/api';
import { useAuth } from '../providers/AuthProvider';
import { useTheme } from '../providers/ThemeProvider';
import { ActionButton, EmptyState, ErrorState, LoadingState, PageHeader, Screen, Surface } from './UI';

type EnrolmentRecord = {
  id: string;
  curriculum: string;
  level: string;
  subjects: string[];
  fee: number;
  amountPaid?: number | null;
  status: string;
  createdAt?: string;
};

const numberFormat = new Intl.NumberFormat('en-UG', { maximumFractionDigits: 0 });

export function StudentFeesScreen() {
  const { session } = useAuth();
  const { theme } = useTheme();
  const queryClient = useQueryClient();
  const [partialAmounts, setPartialAmounts] = useState<Record<string, string>>({});
  const historyQuery = useQuery({
    queryKey: ['enrolment-history', session?.id],
    queryFn: async () => getData<{ items: EnrolmentRecord[] }>('/api/enrolment/my'),
    enabled: Boolean(session)
  });

  const paymentMutation = useMutation({
    mutationFn: async ({ enrolmentId, amount }: { enrolmentId: string; amount: number }) => {
      const response = await api.post(`/api/enrolment/payments/${enrolmentId}/confirm`, {
        amount,
        method: 'mobile-money'
      });
      return response.data.data as { message: string };
    },
    onSuccess: async () => {
      setPartialAmounts({});
      await queryClient.invalidateQueries({ queryKey: ['enrolment-history', session?.id] });
    }
  });

  return (
    <Screen>
      <PageHeader
        eyebrow="Student account"
        title="School fees"
        subtitle="Make a partial payment or pay the remaining balance in full."
      />

      {paymentMutation.isError ? (
        <Surface>
          <Text style={[styles.errorText, { color: theme.colors.danger }]}>{paymentMutation.error.message}</Text>
        </Surface>
      ) : null}
      {paymentMutation.isSuccess ? (
        <Surface>
          <Text style={[styles.successText, { color: theme.colors.success }]}>{paymentMutation.data.message}</Text>
        </Surface>
      ) : null}

      {historyQuery.isPending ? <LoadingState /> : null}
      {historyQuery.isError ? <ErrorState message={historyQuery.error.message} retry={() => void historyQuery.refetch()} /> : null}
      {historyQuery.data?.items.length === 0 ? (
        <EmptyState title="No fees due" message="Your subject registration fees will appear here after you enroll." icon="wallet-outline" />
      ) : null}

      {historyQuery.data?.items.map((record) => {
        const amountPaid = Number(record.amountPaid ?? 0);
        const balance = Math.max(0, Number(record.fee) - amountPaid);
        const partialAmount = Number(partialAmounts[record.id] ?? '');
        const validPartialAmount = Number.isFinite(partialAmount) && partialAmount > 0 && partialAmount < balance;
        const paymentPending = paymentMutation.isPending && paymentMutation.variables?.enrolmentId === record.id;

        return (
          <Surface key={record.id} style={styles.feeCard}>
            <View style={styles.headerRow}>
              <View style={styles.recordTitle}>
                <Text style={[styles.title, { color: theme.colors.text }]}>{record.level} tuition</Text>
                <Text style={[styles.meta, { color: theme.colors.muted }]}>{record.curriculum}</Text>
              </View>
              <Text style={[styles.status, { color: balance === 0 ? theme.colors.success : theme.colors.info }]}>
                {balance === 0 ? 'Paid' : 'Balance due'}
              </Text>
            </View>
            <Text style={[styles.meta, { color: theme.colors.muted }]}>Subjects: {record.subjects.join(', ')}</Text>
            <View style={styles.amounts}>
              <Text style={[styles.meta, { color: theme.colors.muted }]}>Total: UGX {numberFormat.format(record.fee)}</Text>
              <Text style={[styles.meta, { color: theme.colors.muted }]}>Paid: UGX {numberFormat.format(amountPaid)}</Text>
              <Text style={[styles.balance, { color: theme.colors.text }]}>Remaining: UGX {numberFormat.format(balance)}</Text>
            </View>
            {balance > 0 ? (
              <View style={styles.paymentActions}>
                <Text style={[styles.label, { color: theme.colors.muted }]}>Partial payment amount (UGX)</Text>
                <TextInput
                  accessibilityLabel={`Partial payment amount for ${record.level}`}
                  keyboardType="number-pad"
                  value={partialAmounts[record.id] ?? ''}
                  onChangeText={(value) => setPartialAmounts((current) => ({ ...current, [record.id]: value.replace(/[^\d]/g, '') }))}
                  placeholder={`Less than ${numberFormat.format(balance)}`}
                  placeholderTextColor={theme.colors.muted}
                  style={[styles.input, { color: theme.colors.text, borderColor: theme.colors.border, backgroundColor: theme.colors.background }]}
                />
                <ActionButton
                  title={paymentPending ? 'Processing payment…' : 'Make partial payment'}
                  icon="card-outline"
                  disabled={!validPartialAmount || paymentMutation.isPending}
                  onPress={() => paymentMutation.mutate({ enrolmentId: record.id, amount: partialAmount })}
                />
                <ActionButton
                  title={`Pay full balance · UGX ${numberFormat.format(balance)}`}
                  icon="checkmark-circle-outline"
                  variant="quiet"
                  disabled={paymentMutation.isPending}
                  onPress={() => paymentMutation.mutate({ enrolmentId: record.id, amount: balance })}
                />
              </View>
            ) : null}
          </Surface>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  feeCard: { gap: 12 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  recordTitle: { flex: 1, gap: 2 },
  title: { fontFamily: 'Poppins_600SemiBold', fontSize: 16 },
  meta: { fontFamily: 'Inter_400Regular', fontSize: 12, lineHeight: 18 },
  status: { fontFamily: 'Inter_600SemiBold', fontSize: 11, textTransform: 'uppercase' },
  amounts: { gap: 3 },
  balance: { fontFamily: 'Inter_600SemiBold', fontSize: 14 },
  paymentActions: { gap: 8, marginTop: 4 },
  label: { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  input: { minHeight: 46, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, fontFamily: 'Inter_400Regular', fontSize: 14 },
  errorText: { fontFamily: 'Inter_500Medium', fontSize: 13 },
  successText: { fontFamily: 'Inter_500Medium', fontSize: 13 }
});
