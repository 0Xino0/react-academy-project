import { amountLabel, paymentDateLabel, termLabel } from '../../i18n/presentation';
import i18n from '../../i18n/index.ts';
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
  return <bdi dir="ltr" className="tabular-nums [overflow-wrap:anywhere]">{amountLabel(value)}</bdi>;
}

function Balances({ original, paid, waived, remaining, summary = false }: {
  original: string; paid: string; waived: string; remaining: string; summary?: boolean;
}) {
  return (
    <dl className={summary
      ? `${panelClass} grid grid-cols-2 gap-x-3 gap-y-4 p-4 sm:grid-cols-4 sm:p-5`
      : 'grid grid-cols-2 gap-3 rounded-control border border-divider bg-surface-subtle p-3 sm:grid-cols-4'}>
      {([
        { key: 'finance:originalTuition', value: original },
        { key: 'finance:paid', value: paid },
        { key: 'finance:waived', value: waived },
        { key: 'finance:remaining', value: remaining },
      ] as const).map(({ key, value }) => (
        <div key={key} className={`min-w-0 ${summary && value.length > 12 ? 'col-span-2 sm:col-span-1' : ''}`}>
          <dt className="text-meta text-ink-secondary">{i18n.t(key)}</dt>
          <dd className={`mt-1 ${summary ? 'text-body font-semibold sm:text-section-title' : 'text-label'} ${key === 'finance:remaining' ? 'font-semibold text-primary' : ''}`}>
            <Amount value={value} />
          </dd>
        </div>
      ))}
    </dl>
  );
}

function InvoiceRows({ invoices, onOpen }: { invoices: ApiDebt[]; onOpen: OpenDialog }) {
  return (
    <ul role="list" aria-label={i18n.t('finance:invoices')} className={`${panelClass} divide-y divide-divider`}>
      {invoices.map(invoice => {
        const { student, class: courseClass, cancelled_at } = invoice.registration;
        return (
          <li key={invoice.id} className={rowClass}>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <p className="text-meta text-ink-secondary">{i18n.t('finance:invoiceLabel', { id: invoice.id })}</p>
                <h2 className="text-section-title"><bdi>{student.user.first_name} {student.user.last_name}</bdi></h2>
                {student.deleted_at && <p className="text-label text-ink-secondary">{i18n.t('finance:profileDeactivated')}</p>}
              </div>
              <div>
                <p className="text-label font-semibold"><bdi>{courseClass.name}</bdi></p>
                <p className="text-label text-ink-secondary">{termLabel(courseClass.term)} · {cancelled_at ? i18n.t('finance:cancelled') : i18n.t('ui:active')}</p>
              </div>
            </div>
            <Balances original={invoice.total_amount} paid={invoice.paid_amount} waived={invoice.waived_amount} remaining={invoice.remaining_amount} />
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="primary" disabled={invoice.is_settled} onClick={event => onOpen({ kind: 'entry', invoice }, event.currentTarget)}
                aria-label={invoice.is_settled ? i18n.t('finance:invoiceSettled', { id: invoice.id }) : i18n.t('finance:recordInvoicePayment', { id: invoice.id })}>
                {invoice.is_settled ? i18n.t('finance:settled') : i18n.t('finance:recordPayment')}
              </Button>
              {invoice.payments.map(record => (
                <Button key={record.id} variant="quiet" className="underline underline-offset-4" onClick={event => onOpen({ kind: 'details', id: record.id }, event.currentTarget)}>
                  {i18n.t('finance:paymentRecordNumber', { id: record.id })}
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
    <ul role="list" aria-label={i18n.t('finance:paymentRecords')} className={`${panelClass} divide-y divide-divider`}>
      {payments.map(record => {
        const registration = record.debt.registration;
        return (
          <li key={record.id} className={`${rowClass} sm:grid sm:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_auto] sm:items-center sm:gap-4 sm:space-y-0`}>
            <div>
              <p className="text-meta text-ink-secondary">{i18n.t('finance:recordAndInvoiceLabel', { record: record.id, invoice: record.debt_id })}</p>
              <h2 className="text-section-title"><bdi>{registration.student.user.first_name} {registration.student.user.last_name}</bdi></h2>
              <p className="text-label text-ink-secondary"><bdi>{registration.class.name}</bdi> · {termLabel(registration.class.term)}</p>
            </div>
            <dl className="grid grid-cols-2 gap-3 text-label">
              <div><dt className="text-meta text-ink-secondary">{i18n.t('finance:amount')}</dt><dd className="font-semibold"><Amount value={record.amount} /></dd></div>
              <div><dt className="text-meta text-ink-secondary">{i18n.t('finance:paymentDate')}</dt><dd><bdi dir="ltr" className="tabular-nums">{paymentDateLabel(record.paid_at)}</bdi></dd></div>
            </dl>
            <Button aria-label={i18n.t('finance:paymentRecordDetails', { id: record.id })} onClick={event => onOpen({ kind: 'details', id: record.id }, event.currentTarget)}>
              {i18n.t('ui:details')}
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
      if (current === request.current) setLoad({ phase: 'error', message: enrollmentError(error, i18n.t('finance:couldNotLoadAcademyFinancialRecords')) });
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
            <h1 ref={heading} tabIndex={-1} className="text-page-title lg:text-page-title-wide">{i18n.t('ui:financialAffairs')}</h1>
            <p className="max-w-[65ch] text-ink-secondary">{i18n.t('finance:reviewAcademyInvoicesAndRecordAmountsAlreadyPaid')}</p>
          </div>
          <Button disabled={load.phase === 'loading' || dialog?.kind === 'entry'} onClick={() => { heading.current?.focus(); void loadRecords(); }}>
            {i18n.t('finance:reloadFinancialRecords')}
          </Button>
        </header>

        {load.phase === 'error' && <p role="alert" className="rounded-panel border border-danger-border bg-danger-bg p-4 text-danger-fg [overflow-wrap:anywhere]">{load.message}</p>}
        {load.phase === 'loading' && <p role="status" className={`${panelClass} p-4 text-ink-secondary`}>{i18n.t('finance:loadingFinancialRecords')}</p>}

        {data && <>
          <Balances original={data.ledger.original_total} paid={data.ledger.paid_debt} waived={data.ledger.waived_debt} remaining={data.ledger.remaining_debt} summary />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div role="group" aria-label={i18n.t('finance:financialView')} className="flex flex-wrap gap-2">
              <Button aria-pressed={view === 'invoices'} aria-controls="financial-records" variant={view === 'invoices' ? 'primary' : 'secondary'} onClick={() => setView('invoices')}>
                {i18n.t('finance:invoiceCount', { count: data.ledger.data.length })}
              </Button>
              <Button aria-pressed={view === 'payments'} aria-controls="financial-records" variant={view === 'payments' ? 'primary' : 'secondary'} onClick={() => setView('payments')}>
                {i18n.t('finance:paymentRecordCount', { count: data.payments.data.length })}
              </Button>
            </div>
            <p className="text-label text-ink-secondary">{i18n.t('finance:totalInSavedPaymentRecords')} <strong className="text-ink"><Amount value={data.payments.recorded_total} /></strong></p>
          </div>

          <section id="financial-records" aria-label={view === 'invoices' ? i18n.t('finance:invoices') : i18n.t('finance:paymentRecords')}>
            {view === 'invoices' ? (data.ledger.data.length ? <InvoiceRows invoices={data.ledger.data} onOpen={openDialog} />
              : <p role="status" className={`${panelClass} p-4 text-ink-secondary`}>{i18n.t('finance:noInvoicesHaveBeenCreated')}</p>)
              : (data.payments.data.length ? <PaymentRows payments={data.payments.data} onOpen={openDialog} />
                : <p role="status" className={`${panelClass} p-4 text-ink-secondary`}>{i18n.t('finance:noPaymentsHaveBeenRecorded')}</p>)}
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
