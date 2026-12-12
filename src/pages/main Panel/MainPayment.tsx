import { amountLabel, dateLabel, paymentDateLabel } from '../../i18n/presentation';
import i18n from '../../i18n/index.ts';
import { useCallback, useEffect, useRef, useState } from 'react';
import AppShell from '../../components/AppShell';
import UserSidebar from '../../components/UserSidebar';
import PaymentEntryDialog from '../../components/PaymentEntryDialog';
import PaymentDetailsDialog from '../../components/PaymentDetailsDialog';
import Button from '../../components/ui/Button';
import { getDebtsOfStudent } from '../../services/api';
import { enrollmentError } from '../../services/registrations';
import type { ApiDebt, ApiDebtResponse } from '../../types/Debts';
import { useSession } from '../../hooks/useSession';

type Load = { phase: 'loading' } | { phase: 'error'; message: string } | { phase: 'ready'; ledger: ApiDebtResponse };
type PaymentDialog = { kind: 'entry'; invoice: ApiDebt } | { kind: 'details'; id: number };
type OpenDialog = (dialog: PaymentDialog, trigger: HTMLButtonElement) => void;

const panelClass = 'rounded-panel border border-divider bg-surface';

function Amount({ value }: { value: string }) {
  return <bdi dir="ltr" className="tabular-nums [overflow-wrap:anywhere]">{amountLabel(value)}</bdi>;
}

function Invoice({ invoice, onOpen }: { invoice: ApiDebt; onOpen: OpenDialog }) {
  const { class: courseClass, cancelled_at } = invoice.registration;

  return (
    <li className="space-y-4 px-4 py-4 [overflow-wrap:anywhere] sm:px-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 basis-56">
          <p className="text-meta text-ink-secondary">{i18n.t('finance:invoiceLabel', { id: invoice.id })}</p>
          <h3 className="mt-1 text-section-title"><bdi>{courseClass.name}</bdi></h3>
          <p className="mt-1 text-label text-ink-secondary"><bdi dir="ltr">{dateLabel(courseClass.start_date)} – {dateLabel(courseClass.end_date)}</bdi></p>
        </div>
        <p className={`rounded-control border px-2 py-1 text-meta ${cancelled_at
          ? 'border-info-border bg-info-bg text-info-fg' : 'border-divider bg-surface-subtle text-ink-secondary'}`}>
          {cancelled_at ? i18n.t('finance:cancelledHistoryRetained') : i18n.t('finance:activeEnrollment')}
        </p>
      </div>

      <dl className="grid grid-cols-2 gap-3 rounded-control border border-divider bg-surface-subtle p-3 sm:grid-cols-4">
        {([
          ['finance:originalTuition', invoice.total_amount], ['finance:paid', invoice.paid_amount],
          ['finance:waived', invoice.waived_amount], ['finance:remaining', invoice.remaining_amount],
        ] as const).map(([key, amount]) => (
          <div key={key} className="min-w-0">
            <dt className="text-meta text-ink-secondary">{i18n.t(key)}</dt>
            <dd className={`mt-1 text-label ${key === 'finance:remaining' ? 'font-semibold text-primary' : ''}`}><Amount value={amount} /></dd>
          </div>
        ))}
      </dl>

      <Button disabled={invoice.is_settled} aria-label={invoice.is_settled ? i18n.t('finance:invoiceSettled', { id: invoice.id }) : i18n.t('finance:recordInvoicePayment', { id: invoice.id })}
        onClick={event => onOpen({ kind: 'entry', invoice }, event.currentTarget)}>
        {invoice.is_settled ? i18n.t('finance:settled') : i18n.t('finance:recordPayment')}
      </Button>

      {invoice.payments.length ? (
        <div className="space-y-1 border-t border-divider pt-2">
          <h4 className="text-label text-ink-secondary">{i18n.t('finance:paymentRecords')}</h4>
          <ul role="list" aria-label={i18n.t('finance:invoicePayments', { id: invoice.id })} className="space-y-1">
            {invoice.payments.map(record => (
              <li key={record.id}>
                <Button variant="quiet" className="max-w-full flex-wrap justify-start gap-x-2 gap-y-0 text-start" onClick={event => onOpen({ kind: 'details', id: record.id }, event.currentTarget)}>
                  <span className="underline underline-offset-4">{i18n.t('finance:recordLabel', { id: record.id })}</span>
                  <span><Amount value={record.amount} /></span>
                  <bdi dir="ltr" className="text-ink-secondary">{paymentDateLabel(record.paid_at)}</bdi>
                </Button>
              </li>
            ))}
          </ul>
        </div>
      ) : <p className="text-label text-ink-secondary">{i18n.t('finance:noSavedPaymentRecords')}</p>}
    </li>
  );
}

function StudentLedger() {
  const [load, setLoad] = useState<Load>({ phase: 'loading' });
  const [dialog, setDialog] = useState<PaymentDialog | null>(null);
  const request = useRef(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);

  const loadRecords = useCallback(async () => {
    const current = ++request.current;
    setLoad({ phase: 'loading' });
    try {
      const ledger = await getDebtsOfStudent();
      if (current === request.current) setLoad({ phase: 'ready', ledger });
    } catch (error) {
      if (current === request.current) setLoad({ phase: 'error', message: enrollmentError(error, i18n.t('finance:couldNotLoadDebtAndPaymentRecords')) });
    }
  }, []);

  useEffect(() => {
    void loadRecords();
    return () => { request.current += 1; };
  }, [loadRecords]);

  const openDialog: OpenDialog = (next, button) => {
    trigger.current = button;
    setDialog(next);
  };
  const closeDialog = () => setDialog(null);
  const ledger = load.phase === 'ready' ? load.ledger : null;
  const firstUnsettled = ledger?.data.find(invoice => !invoice.is_settled);

  return (
    <AppShell navigation={onNavigate => <UserSidebar responsive onNavigate={onNavigate} />}>
      <div className="space-y-5">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 space-y-2">
            <h1 ref={heading} tabIndex={-1} className="text-page-title lg:text-page-title-wide">{i18n.t('finance:debtAndPaymentRecords')}</h1>
            <p className="max-w-[65ch] text-ink-secondary">{i18n.t('finance:recordAmountsYouHaveAlreadyPaidToThe')}</p>
          </div>
          <Button disabled={load.phase === 'loading' || dialog?.kind === 'entry'} onClick={() => { heading.current?.focus(); void loadRecords(); }}>
            {i18n.t('finance:reloadRecords')}
          </Button>
        </header>

        {load.phase === 'loading' && <p role="status" className={`${panelClass} p-4 text-ink-secondary`}>{i18n.t('finance:loadingRecords')}</p>}
        {load.phase === 'error' && <p role="alert" className="rounded-panel border border-danger-border bg-danger-bg p-4 text-danger-fg [overflow-wrap:anywhere]">{load.message}</p>}

        {ledger && <>
          <section aria-label={i18n.t('finance:accountBalance')} className={`${panelClass} p-4 sm:p-5`}>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-divider pb-4">
              <dl className="min-w-0 flex-1 basis-48">
                <dt className="text-label text-ink-secondary">{i18n.t('finance:remainingDebt')}</dt>
                <dd className="mt-1 text-page-title text-primary"><Amount value={ledger.remaining_debt} /></dd>
              </dl>
              <Button variant="primary" disabled={!firstUnsettled} className="w-full sm:w-auto"
                aria-label={firstUnsettled ? i18n.t('finance:recordFirstInvoicePayment', { id: firstUnsettled.id }) : undefined}
                onClick={event => { if (firstUnsettled) openDialog({ kind: 'entry', invoice: firstUnsettled }, event.currentTarget); }}>
                {i18n.t('finance:recordAPayment')}
              </Button>
            </div>
            <dl className="grid grid-cols-2 gap-3 pt-4 sm:grid-cols-3">
              {[
                [i18n.t('finance:originalTuition'), ledger.original_total], [i18n.t('finance:totalPaid'), ledger.paid_debt], [i18n.t('finance:totalWaived'), ledger.waived_debt],
              ].map(([label, value]) => (
                <div key={label} className={`min-w-0 ${value.length > 12 ? 'col-span-2 sm:col-span-1' : ''}`}>
                  <dt className="text-meta text-ink-secondary">{label}</dt>
                  <dd className="mt-1 text-label font-semibold"><Amount value={value} /></dd>
                </div>
              ))}
            </dl>
          </section>

          <section aria-labelledby="student-invoices-heading" className="space-y-3">
            <h2 id="student-invoices-heading" className="text-section-title">{i18n.t('finance:invoices')}</h2>
            {ledger.data.length ? (
              <ul role="list" aria-labelledby="student-invoices-heading" className={`${panelClass} divide-y divide-divider`}>
                {ledger.data.map(invoice => <Invoice key={invoice.id} invoice={invoice} onOpen={openDialog} />)}
              </ul>
            ) : <p role="status" className={`${panelClass} p-4 text-ink-secondary`}>{i18n.t('finance:noDebtRecords')}</p>}
          </section>
        </>}
      </div>

      {dialog?.kind === 'entry' && <PaymentEntryDialog invoice={dialog.invoice} returnFocusRef={trigger} fallbackFocusRef={heading}
        onClose={closeDialog} onRecorded={record => { setDialog({ kind: 'details', id: record.id }); void loadRecords(); }} />}
      {dialog?.kind === 'details' && <PaymentDetailsDialog key={dialog.id} paymentId={dialog.id} returnFocusRef={trigger} fallbackFocusRef={heading} onClose={closeDialog} />}
    </AppShell>
  );
}

export default function Payment() {
  const userId = useSession()?.user.id;
  return <StudentLedger key={userId} />;
}
