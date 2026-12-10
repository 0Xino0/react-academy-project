import { useCallback, useEffect, useRef, useState } from 'react';
import AdminSidebar from '../../components/AdminSidebar';
import AppShell from '../../components/AppShell';
import PaymentEntryDialog from '../../components/PaymentEntryDialog';
import PaymentDetailsDialog from '../../components/PaymentDetailsDialog';
import Button from '../../components/ui/Button';
import { getDebts, getPayments } from '../../services/api';
import { enrollmentError } from '../../services/registrations';
import type { ApiDebt, ApiDebtResponse } from '../../types/Debts';
import type { ApiPayment, PaymentsResponse } from '../../types/Payments';
import { useSession } from '../../hooks/useSession';

type Data = { ledger: ApiDebtResponse; payments: PaymentsResponse };
type Load = { phase: 'loading' } | { phase: 'error'; message: string } | { phase: 'ready'; data: Data };
type View = 'invoices' | 'payments';
type PaymentDialog = { kind: 'entry'; invoice: ApiDebt } | { kind: 'details'; id: number };
type OpenDialog = (dialog: PaymentDialog, trigger: HTMLButtonElement) => void;

const panelClass = 'rounded-panel border border-divider bg-surface';
const rowClass = 'space-y-3 px-4 py-4 [overflow-wrap:anywhere] sm:px-5';

function Amount({ value }: { value: string }) {
  return <bdi dir="ltr" className="tabular-nums [overflow-wrap:anywhere]">{value}</bdi>;
}

function Balances({ original, paid, waived, remaining, summary = false }: {
  original: string; paid: string; waived: string; remaining: string; summary?: boolean;
}) {
  return (
    <dl className={summary
      ? `${panelClass} grid grid-cols-2 gap-x-3 gap-y-4 p-4 sm:grid-cols-4 sm:p-5`
      : 'grid grid-cols-2 gap-3 rounded-control border border-divider bg-surface-subtle p-3 sm:grid-cols-4'}>
      {[
        { label: 'Original tuition', value: original },
        { label: 'Paid', value: paid },
        { label: 'Waived', value: waived },
        { label: 'Remaining', value: remaining },
      ].map(({ label, value }) => (
        <div key={label} className={`min-w-0 ${summary && value.length > 12 ? 'col-span-2 sm:col-span-1' : ''}`}>
          <dt className="text-meta text-ink-secondary">{label}</dt>
          <dd className={`mt-1 ${summary ? 'text-body font-semibold sm:text-section-title' : 'text-label'} ${label === 'Remaining' ? 'font-semibold text-primary' : ''}`}>
            <Amount value={value} />
          </dd>
        </div>
      ))}
    </dl>
  );
}

function InvoiceRows({ invoices, onOpen }: { invoices: ApiDebt[]; onOpen: OpenDialog }) {
  return (
    <ul role="list" aria-label="Invoices" className={`${panelClass} divide-y divide-divider`}>
      {invoices.map(invoice => {
        const { student, class: courseClass, cancelled_at } = invoice.registration;
        return (
          <li key={invoice.id} className={rowClass}>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <p className="text-meta text-ink-secondary">Invoice #{invoice.id}</p>
                <h2 className="text-section-title"><bdi>{student.user.first_name} {student.user.last_name}</bdi></h2>
                {student.deleted_at && <p className="text-label text-ink-secondary">Profile deactivated</p>}
              </div>
              <div>
                <p className="text-label font-semibold"><bdi>{courseClass.name}</bdi></p>
                <p className="text-label text-ink-secondary">{courseClass.term.season} {courseClass.term.year} · {cancelled_at ? 'Cancelled' : 'Active'}</p>
              </div>
            </div>
            <Balances original={invoice.total_amount} paid={invoice.paid_amount} waived={invoice.waived_amount} remaining={invoice.remaining_amount} />
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="primary" disabled={invoice.is_settled} onClick={event => onOpen({ kind: 'entry', invoice }, event.currentTarget)}
                aria-label={invoice.is_settled ? `Invoice #${invoice.id} settled` : `Record payment for invoice #${invoice.id}`}>
                {invoice.is_settled ? 'Settled' : 'Record payment'}
              </Button>
              {invoice.payments.map(record => (
                <Button key={record.id} variant="quiet" className="underline underline-offset-4" onClick={event => onOpen({ kind: 'details', id: record.id }, event.currentTarget)}>
                  Payment record #{record.id}
                </Button>
              ))}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function PaymentRows({ payments, onOpen }: { payments: ApiPayment[]; onOpen: OpenDialog }) {
  return (
    <ul role="list" aria-label="Payment records" className={`${panelClass} divide-y divide-divider`}>
      {payments.map(record => {
        const registration = record.debt.registration;
        return (
          <li key={record.id} className={`${rowClass} sm:grid sm:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_auto] sm:items-center sm:gap-4 sm:space-y-0`}>
            <div>
              <p className="text-meta text-ink-secondary">Record #{record.id} · Invoice #{record.debt_id}</p>
              <h2 className="text-section-title"><bdi>{registration.student.user.first_name} {registration.student.user.last_name}</bdi></h2>
              <p className="text-label text-ink-secondary"><bdi>{registration.class.name}</bdi> · {registration.class.term.season} {registration.class.term.year}</p>
            </div>
            <dl className="grid grid-cols-2 gap-3 text-label">
              <div><dt className="text-meta text-ink-secondary">Amount</dt><dd className="font-semibold"><Amount value={record.amount} /></dd></div>
              <div><dt className="text-meta text-ink-secondary">Payment date</dt><dd><bdi dir="ltr" className="tabular-nums">{record.display?.paid_at ?? '—'}</bdi></dd></div>
            </dl>
            <Button aria-label={`Details for payment record #${record.id}`} onClick={event => onOpen({ kind: 'details', id: record.id }, event.currentTarget)}>
              Details
            </Button>
          </li>
        );
      })}
    </ul>
  );
}

function FinancialLedger() {
  const [load, setLoad] = useState<Load>({ phase: 'loading' });
  const [view, setView] = useState<View>('invoices');
  const [dialog, setDialog] = useState<PaymentDialog | null>(null);
  const request = useRef(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);

  const loadRecords = useCallback(async () => {
    const current = ++request.current;
    setLoad({ phase: 'loading' });
    try {
      const [ledger, payments] = await Promise.all([getDebts(), getPayments()]);
      if (current === request.current) setLoad({ phase: 'ready', data: { ledger, payments } });
    } catch (error) {
      if (current === request.current) setLoad({ phase: 'error', message: enrollmentError(error, 'Could not load academy financial records.') });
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
  const data = load.phase === 'ready' ? load.data : null;

  return (
    <AppShell navigation={onNavigate => <AdminSidebar responsive onNavigate={onNavigate} />}>
      <div className="space-y-5">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 space-y-2">
            <h1 ref={heading} tabIndex={-1} className="text-page-title lg:text-page-title-wide">Financial affairs</h1>
            <p className="max-w-[65ch] text-ink-secondary">Review academy invoices and record amounts already paid. Waivers are shown separately from payments.</p>
          </div>
          <Button disabled={load.phase === 'loading' || dialog?.kind === 'entry'} onClick={() => { heading.current?.focus(); void loadRecords(); }}>
            Reload financial records
          </Button>
        </header>

        {load.phase === 'error' && <p role="alert" className="rounded-panel border border-danger-border bg-danger-bg p-4 text-danger-fg [overflow-wrap:anywhere]">{load.message}</p>}
        {load.phase === 'loading' && <p role="status" className={`${panelClass} p-4 text-ink-secondary`}>Loading financial records…</p>}

        {data && <>
          <Balances original={data.ledger.original_total} paid={data.ledger.paid_debt} waived={data.ledger.waived_debt} remaining={data.ledger.remaining_debt} summary />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div role="group" aria-label="Financial view" className="flex flex-wrap gap-2">
              <Button aria-pressed={view === 'invoices'} aria-controls="financial-records" variant={view === 'invoices' ? 'primary' : 'secondary'} onClick={() => setView('invoices')}>
                Invoices ({data.ledger.data.length})
              </Button>
              <Button aria-pressed={view === 'payments'} aria-controls="financial-records" variant={view === 'payments' ? 'primary' : 'secondary'} onClick={() => setView('payments')}>
                Payment records ({data.payments.data.length})
              </Button>
            </div>
            <p className="text-label text-ink-secondary">Total in saved payment records: <strong className="text-ink"><Amount value={data.payments.recorded_total} /></strong></p>
          </div>

          <section id="financial-records" aria-label={view === 'invoices' ? 'Invoices' : 'Payment records'}>
            {view === 'invoices' ? (data.ledger.data.length ? <InvoiceRows invoices={data.ledger.data} onOpen={openDialog} />
              : <p role="status" className={`${panelClass} p-4 text-ink-secondary`}>No invoices have been created.</p>)
              : (data.payments.data.length ? <PaymentRows payments={data.payments.data} onOpen={openDialog} />
                : <p role="status" className={`${panelClass} p-4 text-ink-secondary`}>No payments have been recorded.</p>)}
          </section>
        </>}
      </div>

      {dialog?.kind === 'entry' && <PaymentEntryDialog invoice={dialog.invoice} returnFocusRef={trigger} fallbackFocusRef={heading}
        onClose={closeDialog} onRecorded={record => { setDialog({ kind: 'details', id: record.id }); void loadRecords(); }} />}
      {dialog?.kind === 'details' && <PaymentDetailsDialog key={dialog.id} paymentId={dialog.id} returnFocusRef={trigger} fallbackFocusRef={heading} onClose={closeDialog} />}
    </AppShell>
  );
}

export default function Financial() {
  const userId = useSession()?.user.id;
  return <FinancialLedger key={userId} />;
}
