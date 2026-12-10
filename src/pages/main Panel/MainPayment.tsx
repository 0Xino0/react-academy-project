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
  return <bdi dir="ltr" className="tabular-nums [overflow-wrap:anywhere]">{value}</bdi>;
}

function Invoice({ invoice, onOpen }: { invoice: ApiDebt; onOpen: OpenDialog }) {
  const { class: courseClass, cancelled_at } = invoice.registration;
  const dates = courseClass.display;
  return (
    <li className="space-y-4 px-4 py-4 [overflow-wrap:anywhere] sm:px-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 basis-56">
          <p className="text-meta text-ink-secondary">Invoice #{invoice.id}</p>
          <h3 className="mt-1 text-section-title"><bdi>{courseClass.name}</bdi></h3>
          <p className="mt-1 text-label text-ink-secondary"><bdi dir="ltr">{dates?.start_date ?? '—'} – {dates?.end_date ?? '—'}</bdi></p>
        </div>
        <p className={`rounded-control border px-2 py-1 text-meta ${cancelled_at
          ? 'border-info-border bg-info-bg text-info-fg' : 'border-divider bg-surface-subtle text-ink-secondary'}`}>
          {cancelled_at ? 'Cancelled (history retained)' : 'Active enrollment'}
        </p>
      </div>

      <dl className="grid grid-cols-2 gap-3 rounded-control border border-divider bg-surface-subtle p-3 sm:grid-cols-4">
        {[
          ['Original tuition', invoice.total_amount], ['Paid', invoice.paid_amount],
          ['Waived', invoice.waived_amount], ['Remaining', invoice.remaining_amount],
        ].map(([label, amount]) => (
          <div key={label} className="min-w-0">
            <dt className="text-meta text-ink-secondary">{label}</dt>
            <dd className={`mt-1 text-label ${label === 'Remaining' ? 'font-semibold text-primary' : ''}`}><Amount value={amount} /></dd>
          </div>
        ))}
      </dl>

      <Button disabled={invoice.is_settled} aria-label={invoice.is_settled ? `Invoice #${invoice.id} settled` : `Record payment for invoice #${invoice.id}`}
        onClick={event => onOpen({ kind: 'entry', invoice }, event.currentTarget)}>
        {invoice.is_settled ? 'Settled' : 'Record payment'}
      </Button>

      {invoice.payments.length ? (
        <div className="space-y-1 border-t border-divider pt-2">
          <h4 className="text-label text-ink-secondary">Payment records</h4>
          <ul role="list" aria-label={`Payment records for invoice #${invoice.id}`} className="space-y-1">
            {invoice.payments.map(record => (
              <li key={record.id}>
                <Button variant="quiet" className="max-w-full flex-wrap justify-start gap-x-2 gap-y-0 text-start" onClick={event => onOpen({ kind: 'details', id: record.id }, event.currentTarget)}>
                  <span className="underline underline-offset-4">Record #{record.id}</span>
                  <span><Amount value={record.amount} /></span>
                  <bdi dir="ltr" className="text-ink-secondary">{record.display?.paid_at ?? '—'}</bdi>
                </Button>
              </li>
            ))}
          </ul>
        </div>
      ) : <p className="text-label text-ink-secondary">No saved payment records.</p>}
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
      if (current === request.current) setLoad({ phase: 'error', message: enrollmentError(error, 'Could not load debt and payment records.') });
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
            <h1 ref={heading} tabIndex={-1} className="text-page-title lg:text-page-title-wide">Debt and payment records</h1>
            <p className="max-w-[65ch] text-ink-secondary">Record amounts you have already paid to the academy. This page does not transfer money through a bank gateway.</p>
          </div>
          <Button disabled={load.phase === 'loading' || dialog?.kind === 'entry'} onClick={() => { heading.current?.focus(); void loadRecords(); }}>
            Reload records
          </Button>
        </header>

        {load.phase === 'loading' && <p role="status" className={`${panelClass} p-4 text-ink-secondary`}>Loading records…</p>}
        {load.phase === 'error' && <p role="alert" className="rounded-panel border border-danger-border bg-danger-bg p-4 text-danger-fg [overflow-wrap:anywhere]">{load.message}</p>}

        {ledger && <>
          <section aria-label="Account balance" className={`${panelClass} p-4 sm:p-5`}>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-divider pb-4">
              <dl className="min-w-0 flex-1 basis-48">
                <dt className="text-label text-ink-secondary">Remaining debt</dt>
                <dd className="mt-1 text-page-title text-primary"><Amount value={ledger.remaining_debt} /></dd>
              </dl>
              <Button variant="primary" disabled={!firstUnsettled} className="w-full sm:w-auto"
                aria-label={firstUnsettled ? `Record a payment for invoice #${firstUnsettled.id}` : undefined}
                onClick={event => { if (firstUnsettled) openDialog({ kind: 'entry', invoice: firstUnsettled }, event.currentTarget); }}>
                Record a payment
              </Button>
            </div>
            <dl className="grid grid-cols-2 gap-3 pt-4 sm:grid-cols-3">
              {[
                ['Original tuition', ledger.original_total], ['Total paid', ledger.paid_debt], ['Total waived', ledger.waived_debt],
              ].map(([label, value]) => (
                <div key={label} className={`min-w-0 ${value.length > 12 ? 'col-span-2 sm:col-span-1' : ''}`}>
                  <dt className="text-meta text-ink-secondary">{label}</dt>
                  <dd className="mt-1 text-label font-semibold"><Amount value={value} /></dd>
                </div>
              ))}
            </dl>
          </section>

          <section aria-labelledby="student-invoices-heading" className="space-y-3">
            <h2 id="student-invoices-heading" className="text-section-title">Invoices</h2>
            {ledger.data.length ? (
              <ul role="list" aria-labelledby="student-invoices-heading" className={`${panelClass} divide-y divide-divider`}>
                {ledger.data.map(invoice => <Invoice key={invoice.id} invoice={invoice} onOpen={openDialog} />)}
              </ul>
            ) : <p role="status" className={`${panelClass} p-4 text-ink-secondary`}>No debt records.</p>}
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
