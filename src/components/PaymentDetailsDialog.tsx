import { amountLabel, paymentDateLabel, termLabel, timestampLabel } from '../i18n/presentation';
import i18n from '../i18n/index.ts';
import { useEffect, useRef, useState, type RefObject } from 'react';
import Button from './ui/Button';
import Dialog from './ui/Dialog';
import { getPayment } from '../services/api';
import { enrollmentError } from '../services/registrations';
import type { ApiPayment } from '../types/Payments';
import { useSession } from '../hooks/useSession';

interface Props {
  paymentId: number;
  returnFocusRef?: RefObject<HTMLElement>;
  fallbackFocusRef?: RefObject<HTMLElement>;
  onClose: () => void;
}

export default function PaymentDetailsDialog({ paymentId, returnFocusRef, fallbackFocusRef, onClose }: Props) {
  const userId = useSession()?.user.id;
  const [origin] = useState(() => ({ current: document.activeElement instanceof HTMLElement ? document.activeElement : null }));
  const [fallback] = useState(() => ({ current: document.querySelector<HTMLElement>('main button') }));
  const closeButton = useRef<HTMLButtonElement>(null);
  const [payment, setPayment] = useState<ApiPayment | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let active = true;
    setPayment(null); setError(null);
    getPayment(paymentId).then(response => { if (active) setPayment(response.data); })
      .catch(error => { if (active) setError(enrollmentError(error, i18n.t('finance:couldNotLoadThePaymentRecord'))); });
    return () => { active = false; };
  }, [paymentId, userId, revision]);
  const registration = payment?.debt.registration;
  return (
    <Dialog title={i18n.t('finance:paymentRecordNumber', { id: paymentId })} closeLabel={i18n.t('finance:closePaymentDetails')}
      returnFocusRef={returnFocusRef ?? origin} fallbackFocusRef={fallbackFocusRef ?? fallback} onClose={onClose}>
      <div className="space-y-4 [overflow-wrap:anywhere]">
        {error && (
          <div className="space-y-3 rounded-control border border-danger-border bg-danger-bg p-3 text-danger-fg">
            <p role="alert">{error}</p>
            <Button onClick={() => { closeButton.current?.focus(); setRevision(value => value + 1); }}>{i18n.t('finance:reloadRecord')}</Button>
          </div>
        )}
        {!payment && !error && <p role="status" className="text-ink-secondary">{i18n.t('finance:loadingPaymentDetails')}</p>}
        {payment && registration && <>
          <div>
            <p className="text-label font-semibold"><bdi>{registration.student.user.first_name} {registration.student.user.last_name}</bdi></p>
            <p className="text-ink-secondary"><bdi>{registration.class.name}</bdi> · {termLabel(registration.class.term)}</p>
          </div>
          <dl className="grid grid-cols-2 gap-3 rounded-control border border-divider bg-surface-subtle p-3">{[
            [i18n.t('finance:invoiceDetails'), String(payment.debt.id)], [i18n.t('finance:recordedAmount'), amountLabel(payment.amount)], [i18n.t('finance:paymentDate'), paymentDateLabel(payment.paid_at)],
            [i18n.t('finance:recordCreated'), timestampLabel(payment.created_at)], [i18n.t('finance:originalTuition'), amountLabel(payment.debt.total_amount)],
            [i18n.t('finance:paidToDate'), amountLabel(payment.debt.paid_amount)], [i18n.t('finance:waived'), amountLabel(payment.debt.waived_amount)], [i18n.t('finance:remainingNow'), amountLabel(payment.debt.remaining_amount)],
          ].map(([label, value]) => (
            <div key={label}><dt className="text-meta text-ink-secondary">{label}</dt><dd className="text-label tabular-nums"><bdi dir="ltr">{value}</bdi></dd></div>
          ))}</dl>
          <div className="space-y-1 text-label text-ink-secondary">
            <p>{i18n.t('finance:enrollment')} {registration.cancelled_at ? i18n.t('finance:cancelledHistoryRetained') : i18n.t('ui:active')} {registration.cancelled_at && <bdi dir="ltr">{timestampLabel(registration.cancelled_at)}</bdi>}</p>
            {registration.student.deleted_at && <p>{i18n.t('finance:studentProfileIsDeactivatedFinancialHistoryIsRetained')}</p>}
            <p>{i18n.t('finance:thisIsAnAcademyPaymentRecordInvoiceBalances')}</p>
          </div>
        </>}
        <div className="flex justify-end"><Button ref={closeButton} onClick={onClose}>{i18n.t('ui:close')}</Button></div>
      </div>
    </Dialog>
  );
}
