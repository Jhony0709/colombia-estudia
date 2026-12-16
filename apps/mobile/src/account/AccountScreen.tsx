import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import {
  Badge,
  Button,
  Card,
  Disclosure,
  EmptyState,
  ListItem,
  Message,
  Row,
  Skeleton,
  Stack,
  Swap,
  Text,
} from '@fluxus-ui/native';
import { ApiError } from '../api';
import { copy } from '../copy';
import { BrandHeader, BrandScreen } from '../ui/brand';
import { longDate, money } from '../learn/format';
import { getAccounts, type Account } from './api';

const t = copy.account;
const STATUS_TONE = {
  CURRENT: 'success',
  OVERDUE: 'danger',
  IN_AGREEMENT: 'info',
  PARTNER_PAID: 'neutral',
} as const;
const INSTALLMENT_TONE = {
  OPEN: 'neutral',
  PARTIALLY_PAID: 'info',
  PAID: 'success',
  VOID: 'neutral',
} as const;

type Loaded = { accounts: Account[] } | 'none';

function AccountCard({ account }: { account: Account }) {
  const next = account.summary.next;
  const opens = account.installments.find((i) => i.id === next?.id)?.unlocks ?? [];
  const agreement = account.agreements.find((a) => a.status === 'ACTIVE');

  return (
    <Card>
      <Stack gap="3">
        <Row wrap justify="space-between">
          <Text variant="title">{account.cohort.programName}</Text>
          {account.status && (
            <Badge tone={STATUS_TONE[account.status]}>{t.statuses[account.status]}</Badge>
          )}
        </Row>
        <Text tone="muted">
          {next
            ? t.nextInstallment(next.position, money(next.amount), longDate(next.dueOn))
            : t.allPaid}
        </Text>
        {agreement && <Text>{t.agreementActive(longDate(agreement.signedAt))}</Text>}
        {next && opens.length > 0 && <Text>{t.opens(next.position, opens.join(', '))}</Text>}
        <Disclosure title={t.installments}>
          <Stack gap="1">
            {account.installments
              .filter((i) => i.status !== 'VOID')
              .map((i) => (
                <ListItem
                  key={i.id}
                  title={`${t.installment(i.position)} · ${money(i.amount)}`}
                  description={t.dueOn(longDate(i.dueOn))}
                  trailing={
                    <Badge tone={i.overdue ? 'danger' : INSTALLMENT_TONE[i.status]} look="dot">
                      {i.overdue ? t.overdue : t.installmentStatuses[i.status]}
                    </Badge>
                  }
                />
              ))}
          </Stack>
        </Disclosure>
        <Disclosure title={t.payments}>
          {account.payments.filter((p) => !p.voidedAt).length === 0 ? (
            <Text tone="muted">{t.noPayments}</Text>
          ) : (
            <Stack gap="1">
              {account.payments
                .filter((p) => !p.voidedAt)
                .map((p) => (
                  <ListItem
                    key={p.id}
                    title={`${t.installment(p.installmentPosition)} · ${money(p.amount)}`}
                    description={`${t.methods[p.method]} · ${longDate(p.paidAt)}`}
                    trailing={
                      <Badge tone={p.confirmedAt ? 'success' : 'warning'} look="dot">
                        {p.confirmedAt ? t.confirmed : t.processing}
                      </Badge>
                    }
                  />
                ))}
            </Stack>
          )}
        </Disclosure>
      </Stack>
    </Card>
  );
}

/** Pagos, solo para consultar (reference/03-ui/movil.md, M2; 30/11): en la app no se paga. */
export function AccountScreen() {
  const [data, setData] = useState<Loaded | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(
    () =>
      getAccounts().then(
        (next) => {
          setData(next);
          setFailed(false);
        },
        (error: unknown) => {
          if (error instanceof ApiError && error.status === 404) return setData('none');
          setFailed(true);
          throw error;
        }
      ),
    []
  );
  useFocusEffect(
    useCallback(() => {
      load().catch(() => undefined);
    }, [load])
  );

  return (
    <BrandScreen
      help
      onRefresh={() => load()}
      header={<BrandHeader title={t.title} subtitle={t.description} />}
    >
      {failed && (
        <>
          <Message tone="danger">{copy.loadFailed}</Message>
          <Button variant="secondary" onPress={load}>
            {copy.retry}
          </Button>
        </>
      )}
      <Swap id={data === null ? 'loading' : data === 'none' ? 'none' : 'accounts'}>
        {data === null ? (
          <Stack>
            <Skeleton height={180} />
            <Skeleton height={56} />
          </Stack>
        ) : data === 'none' ? (
          <EmptyState title={t.empty}>{t.emptyHint}</EmptyState>
        ) : (
          <Stack gap="4">
            {data.accounts.map((account) => (
              <AccountCard key={account.enrollmentId} account={account} />
            ))}
          </Stack>
        )}
      </Swap>
    </BrandScreen>
  );
}
